import { env } from "../env";
import { resolve } from "node:path";
import { sqliteJwtKey } from "./sqldauth";

const PG_INIT = resolve(import.meta.dir, "../../docker/postgres-init.sh");
const DOCKER_DIR = resolve(import.meta.dir, "../../docker");
const DB_NETWORK = "kiln-dbs";
let dbNetwork: Promise<void> | null = null;

export const DB_TYPES = ["redis", "postgres", "sqlite", "mongo", "mysql", "clickhouse"] as const;
export type DbType = (typeof DB_TYPES)[number];

export const PORT_MIN = 20000;
export const PORT_MAX = 29999;

export type DbRow = {
    id: string;
    user_id: string;
    name: string;
    type: DbType;
    container: string;
    volume: string;
    port: number;
    username: string;
    password: string;
    status: string;
    created_at: Date;
    webhook_url?: string | null;
    allowed_origins?: string[];
};

async function docker(...args: string[]): Promise<string> {
    const proc = Bun.spawn(["docker", ...args], { stdout: "pipe", stderr: "pipe" });
    const [out, err, code] = await Promise.all([
        new Response(proc.stdout).text(),
        new Response(proc.stderr).text(),
        proc.exited,
    ]);
    if (code !== 0) throw new Error(err.trim() || `docker exited with ${code}`);
    return out.trim();
}

const isMissing = (err: unknown) => err instanceof Error && /no such/i.test(err.message);

export function ensureDbNetwork(): Promise<void> {
    dbNetwork ??= docker("network", "inspect", DB_NETWORK)
        .catch(() =>
            docker("network", "create", "--driver", "bridge", "-o", "com.docker.network.bridge.enable_icc=false", DB_NETWORK),
        )
        .then(() => {})
        .catch((e) => {
            dbNetwork = null;
            throw e;
        });
    return dbNetwork;
}

export async function onDbNetwork(container: string): Promise<boolean> {
    try {
        const out = await docker("inspect", "-f", "{{range $n, $_ := .NetworkSettings.Networks}}{{$n}} {{end}}", container);
        return out.split(/\s+/).includes(DB_NETWORK);
    } catch {
        return false;
    }
}

function spec(type: DbType, username: string, password: string) {
    switch (type) {
        case "postgres":
            return {
                image: "postgres:16-alpine",
                internalPort: 5432,
                mount: "/var/lib/postgresql/data",
                bind: "0.0.0.0",
                env: [
                    "POSTGRES_USER=postgres",
                    `POSTGRES_PASSWORD=${Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString("base64url")}`,
                    "POSTGRES_DB=kiln",
                    `KILN_APP_USER=${username}`,
                    `KILN_APP_PASSWORD=${password}`,
                ],
                mounts: [`${PG_INIT}:/docker-entrypoint-initdb.d/10-kiln-user.sh:ro`],
                cmd: [] as string[],
            };
        case "redis":
            return {
                image: "redis:7-alpine",
                internalPort: 6379,
                mount: "/data",
                bind: "0.0.0.0",
                env: [] as string[],
                cmd: ["redis-server", "--requirepass", password, "--appendonly", "yes"],
            };
        case "mongo":
            return {
                image: "mongo:7",
                internalPort: 27017,
                mount: "/data/db",
                bind: "0.0.0.0",
                env: [
                    `MONGO_INITDB_ROOT_USERNAME=${username}`,
                    `MONGO_INITDB_ROOT_PASSWORD=${password}`,
                ],
                cmd: [] as string[],
            };
        case "sqlite":
            return {
                image: "ghcr.io/tursodatabase/libsql-server:latest",
                internalPort: 8080,
                mount: "/var/lib/sqld",
                bind: "127.0.0.1",
                env: [`SQLD_AUTH_JWT_KEY=${sqliteJwtKey(password)}`],
                cmd: [] as string[],
            };
        case "mysql":
            return {
                image: "mysql:8.4",
                internalPort: 3306,
                mount: "/var/lib/mysql",
                bind: "0.0.0.0",
                env: [
                    `MYSQL_ROOT_PASSWORD=${Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString("base64url")}`,
                    "MYSQL_ROOT_HOST=localhost",
                    "MYSQL_DATABASE=kiln",
                    `MYSQL_USER=${username}`,
                    `MYSQL_PASSWORD=${password}`,
                ],
                cmd: [
                    "--performance-schema=OFF",
                    "--innodb-buffer-pool-size=128M",
                    "--max-connections=60",
                    "--local-infile=0",
                    "--skip-name-resolve",
                ],
                limits: { memory: "512m", cpus: "0.5", pids: 512 },
            };
        case "clickhouse":
            return {
                image: "clickhouse/clickhouse-server:25.8",
                internalPort: 8123,
                mount: "/var/lib/clickhouse",
                bind: "0.0.0.0",
                env: [
                    `CLICKHOUSE_USER=${username}`,
                    `CLICKHOUSE_PASSWORD=${password}`,
                    "CLICKHOUSE_DB=kiln",
                    "CLICKHOUSE_DEFAULT_ACCESS_MANAGEMENT=0",
                ],
                mounts: [
                    `${DOCKER_DIR}/clickhouse-config.xml:/etc/clickhouse-server/config.d/kiln.xml:ro`,
                    `${DOCKER_DIR}/clickhouse-users.xml:/etc/clickhouse-server/users.d/kiln-limits.xml:ro`,
                ],
                cmd: [] as string[],
                limits: { memory: "1g", cpus: "1", pids: 2048 },
            };
    }
}

export async function runContainer(row: DbRow) {
    const s = spec(row.type, row.username, row.password);
    await ensureDbNetwork();
    await docker(
        "run", "-d",
        "--name", row.container,
        "--restart", "unless-stopped",
        "--memory", s.limits?.memory ?? "256m",
        "--cpus", s.limits?.cpus ?? "0.5",
        "--pids-limit", String(s.limits?.pids ?? 512),
        "--security-opt", "no-new-privileges",
        "--network", DB_NETWORK,
        "--label", "kiln.db=1",
        "-v", `${row.volume}:${s.mount}`,
        ...(s.mounts ?? []).flatMap((m) => ["-v", m]),
        "-p", `${s.bind}:${row.port}:${s.internalPort}`,
        ...s.env.flatMap((e) => ["-e", e]),
        s.image,
        ...s.cmd,
    );
}

export async function recreateContainer(row: DbRow) {
    await docker("stop", "-t", "30", row.container).catch(() => {});
    try {
        await docker("rm", "-f", row.container);
    } catch (err) {
        if (!isMissing(err)) throw err;
    }
    await runContainer(row);
}

export const startContainer = (container: string) => docker("start", container);
export const stopContainer = (container: string) => docker("stop", container);
export const restartContainer = (container: string) => docker("restart", container);
export const renameContainer = (from: string, to: string) => docker("rename", from, to);

export async function removeContainer(container: string, volume: string) {
    try {
        await docker("rm", "-f", container);
    } catch (err) {
        if (!isMissing(err)) throw err;
    }
    try {
        await docker("volume", "rm", volume);
    } catch (err) {
        if (!isMissing(err)) throw err;
    }
}

export function connectionString(row: DbRow): string {
    const host = row.type === "sqlite" ? "127.0.0.1" : env.DB_PUBLIC_HOST;
    switch (row.type) {
        case "postgres":
            return `postgres://${row.username}:${row.password}@${host}:${row.port}/kiln`;
        case "redis":
            return `redis://:${row.password}@${host}:${row.port}`;
        case "mongo":
            return `mongodb://${row.username}:${row.password}@${host}:${row.port}`;
        case "sqlite":
            return `http://${host}:${row.port}`;
        case "mysql":
            return `mysql://${row.username}:${row.password}@${host}:${row.port}/kiln`;
        case "clickhouse":
            return `http://${row.username}:${row.password}@${host}:${row.port}/?database=kiln`;
    }
}