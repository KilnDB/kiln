import type { AppConfig } from "./config";
import { docker } from "./docker";

export class DbGuardError extends Error {}

const HELP = "Databases can't run inside apps, create one under Databases instead.";
export const runtimeMessage = (proc: string) =>
    `This app was running a database server (${proc}), so it was stopped and removed. ${HELP}`;

const IMAGES = new Set([
    "postgres", "postgresql", "postgis", "pgvector", "timescaledb", "cockroach", "cockroachdb",
    "mysql", "mysql-server", "mariadb", "percona", "percona-server",
    "mongo", "mongodb", "mongodb-community-server",
    "redis", "redis-stack", "redis-stack-server", "valkey", "keydb", "dragonfly",
    "couchdb", "cassandra", "scylla", "influxdb", "clickhouse", "clickhouse-server",
    "neo4j", "arangodb", "rethinkdb", "surrealdb", "questdb", "memgraph", "yugabyte", "tidb",
    "sqld", "libsql-server",
]);

const EXES = new Set([
    "postgres", "postmaster", "initdb", "pg_ctl", "pg_ctlcluster",
    "mysqld", "mysqld_safe", "mariadbd", "mariadbd-safe", "mongod",
    "redis-server", "valkey-server", "keydb-server", "dragonfly",
    "cockroach", "sqld", "clickhouse-server", "influxd", "rethinkdb", "surreal", "arangod", "questdb",
    "cassandra", "couchdb",
]);

const ENV_MARKERS = new Set([
    "PG_MAJOR", "PG_VERSION", "PGDATA", "MYSQL_MAJOR", "MYSQL_VERSION", "MARIADB_MAJOR", "MARIADB_VERSION",
    "MONGO_MAJOR", "MONGO_VERSION", "REDIS_VERSION", "REDIS_DOWNLOAD_URL", "VALKEY_VERSION",
    "COUCHDB_VERSION", "CASSANDRA_VERSION", "INFLUXDB_VERSION", "CLICKHOUSE_VERSION",
]);

const DB_PORTS = new Set([5432, 3306, 27017, 6379, 5984, 9042, 26257]);

const SERVER_PACKAGES = new RegExp(
    "(?<![\\w.-])(?:postgresql(?:-\\d+(?:\\.\\d+)?|-server|-contrib)?|postgres-server|mysql-server|mysql-community-server|" +
        "mariadb(?:-server)?|mongodb(?:-org|-server)?|mongod|redis(?:-server)?|valkey(?:-server)?|keydb|couchdb|" +
        "cassandra|influxdb2?|clickhouse(?:-server)?|rethinkdb)(?![\\w.-])",
);
const INSTALL = /^\s*(?:sudo\s+)?(?:apt-get|apt|apk|yum|dnf|microdnf|zypper|pacman|brew)\b/;

const base = (word: string) => (word.split("/").pop() ?? "").toLowerCase();

function imageName(ref: string): string {
    return base(ref.split("@")[0]!).split(":")[0]!;
}
const isDbImage = (ref: string) => IMAGES.has(imageName(ref));

function programOf(command: string): string {
    const words = command.trim().split(/\s+/).filter(Boolean);
    let i = 0;
    while (i < words.length) {
        const w = words[i]!;
        if (/^[A-Za-z_]\w*=/.test(w) || ["exec", "nohup", "sudo", "time", "env"].includes(w)) i++;
        else if (w === "gosu" || w === "su-exec") i += 2;
        else break;
    }
    return base((words[i] ?? "").replace(/^["'(]+|["')]+$/g, ""));
}

function programsOf(argv: string[]): string[] {
    const first = base(argv[0] ?? "");
    if (["sh", "bash", "ash", "dash", "zsh"].includes(first)) {
        const at = argv.indexOf("-c");
        const script = at >= 0 ? (argv[at + 1] ?? "") : "";
        return script.split(/&&|\|\||[;|&\n]/).map(programOf).filter(Boolean);
    }
    return first ? [first] : [];
}

const startsDb = (argv: string[]) => programsOf(argv).find((p) => EXES.has(p));

export function checkConfig(config: AppConfig) {
    if (config.build.image && isDbImage(config.build.image)) {
        throw new DbGuardError(`The image "${config.build.image}" is a database. ${HELP}`);
    }
    if (DB_PORTS.has(config.run.port)) {
        throw new DbGuardError(`Port ${config.run.port} is a database port. ${HELP}`);
    }
    const prog = startsDb(config.run.command ?? []);
    if (prog) throw new DbGuardError(`The run command starts ${prog}, a database server. ${HELP}`);
}

type Step = { line: number; op: string; args: string };

function steps(text: string): Step[] {
    const out: Step[] = [];
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
        let raw = lines[i]!;
        const line = i + 1;
        if (/^\s*(#|$)/.test(raw)) continue;
        while (/\\\s*$/.test(raw) && i + 1 < lines.length) {
            raw = raw.replace(/\\\s*$/, " ") + lines[++i]!.replace(/^\s*#.*$/, "");
        }
        const m = /^\s*([A-Za-z]+)\s+([\s\S]*)$/.exec(raw);
        if (m) out.push({ line, op: m[1]!.toUpperCase(), args: m[2]!.trim() });
    }
    return out;
}

function argvOf(args: string): string[] {
    if (args.startsWith("[")) {
        try {
            const v = JSON.parse(args);
            if (Array.isArray(v)) return v.map(String);
        } catch {}
    }
    return ["sh", "-c", args]; /* shell form */
}

export function checkDockerfile(text: string) {
    const fail = (s: Step, what: string): never => {
        throw new DbGuardError(`Dockerfile line ${s.line} ${what}. ${HELP}`);
    };

    for (const s of steps(text)) {
        if (s.op === "FROM") {
            const ref = s.args.split(/\s+/).find((w) => !w.startsWith("--"));
            if (ref && isDbImage(ref)) fail(s, `starts from the "${imageName(ref)}" image`);
        } else if (s.op === "COPY" || s.op === "ADD") {
            const from = /--from=(\S+)/.exec(s.args)?.[1];
            if (from && isDbImage(from)) fail(s, `copies from the "${imageName(from)}" image`);
        } else if (s.op === "RUN") {
            for (const part of s.args.split(/&&|\|\||;|\n/)) {
                if (INSTALL.test(part) && SERVER_PACKAGES.test(part)) fail(s, "installs a database server");
            }
        } else if (s.op === "CMD" || s.op === "ENTRYPOINT") {
            const prog = startsDb(argvOf(s.args));
            if (prog) fail(s, `starts ${prog}, a database server`);
        }
    }
}

export async function checkImage(image: string) {
    const cfg = JSON.parse(await docker("image", "inspect", "-f", "{{json .Config}}", image)) as {
        Env?: string[] | null;
        ExposedPorts?: Record<string, unknown> | null;
        Entrypoint?: string[] | null;
        Cmd?: string[] | null;
    };

    let problem: string | null = null;

    const marker = (cfg.Env ?? []).map((e) => e.split("=")[0]!).find((k) => ENV_MARKERS.has(k));
    if (marker) problem = `This image is built on a database image (${marker} is set)`;

    const port = Object.keys(cfg.ExposedPorts ?? {})
        .map((p) => Number(p.split("/")[0]))
        .find((p) => DB_PORTS.has(p));
    if (!problem && port) problem = `This image exposes ${port}, a database port`;

    const prog = startsDb(cfg.Entrypoint ?? []) ?? startsDb(cfg.Cmd ?? []);
    if (!problem && prog) problem = `This image starts ${prog}, a database server`;

    if (problem) {
        await docker("image", "rm", "-f", image).catch(() => {});
        throw new DbGuardError(`${problem}. ${HELP}`);
    }
}

function isDbProcess(comm: string): boolean {
    /* the kernel cuts process names at 15 characters */
    return EXES.has(comm) || (comm.length >= 15 && [...EXES].some((e) => e.startsWith(comm)));
}

export async function databaseProcess(container: string): Promise<string | null> {
    let out: string;
    try {
        out = await docker("top", container, "-eo", "comm");
    } catch {
        return null;
    }
    for (const line of out.split("\n").slice(1)) {
        const comm = line.trim().toLowerCase();
        if (comm && isDbProcess(comm)) return comm;
    }
    return null;
}

export async function assertNoDatabase(container: string) {
    const found = await databaseProcess(container);
    if (!found) return;
    await docker("rm", "-f", container).catch(() => {});
    throw new DbGuardError(`This app is running a database server (${found}). ${HELP}`);
}

export function startDbGuard(onFound: (appId: string, proc: string) => Promise<void>, everyMs = 30_000) {
    let busy = false;

    const scan = async () => {
        if (busy) return;
        busy = true;
        try {
            const list = await docker("ps", "--filter", "label=kiln.app=1", "--format", `{{.Names}} {{.Label "kiln.id"}}`);
            for (const row of list.split("\n").filter(Boolean)) {
                const [name, id] = row.split(" ");
                if (!name || !id) continue;

                const found = await databaseProcess(name);
                if (!found) continue;

                console.log(`[dbguard] ${name} is running ${found}, removing it`);
                await docker("rm", "-f", name).catch(() => {});
                await onFound(id, found);
            }
        } catch (e) {
            console.error("[dbguard] scan failed:", e);
        } finally {
            busy = false;
        }
    };

    setTimeout(scan, 10_000);
    setInterval(scan, everyMs);
}
