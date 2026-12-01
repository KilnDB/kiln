import { SQL, type Subprocess } from "bun";
import Redis from "ioredis";
import { MongoClient } from "mongodb";
import mysql from "mysql2/promise";
import { env } from "../env";
import type { DbRow } from "./databases";

export type Engine = "postgres" | "mysql" | "mongo" | "redis";

export class MigrationError extends Error {
    constructor(
        message: string,
        public stage: "type" | "online" | "run" = "run",
    ) {
        super(message);
    }
}

export type Source = {
    engine: Engine;
    url: string;
    host: string;
    port: number;
    user: string;
    password: string;
    database: string;
};

export type Found = {
    engine: Engine;
    version: string;
    size_bytes: number;
    data_bytes: number;
    items: number;
    items_label: string;
    major: number;
};

export type Progress = { phase: string; percent: number; detail?: string };
export type Report = (p: Progress) => void;
export type Ctl = { cancelled: boolean; procs: Set<Subprocess> };

const SCHEMES: Record<string, Engine> = {
    postgres: "postgres",
    postgresql: "postgres",
    mysql: "mysql",
    mongodb: "mongo",
    redis: "redis",
    rediss: "redis",
};

const DEFAULT_PORT: Record<Engine, number> = { postgres: 5432, mysql: 3306, mongo: 27017, redis: 6379 };

const RAILWAY_HOST = /(^|\.)rlwy\.net$/i;

export function parseSource(raw: unknown): Source {
    if (typeof raw !== "string" || !raw.trim() || raw.length > 2048) {
        throw new MigrationError("Paste the database URL from Railway", "type");
    }

    let u: URL;
    try {
        u = new URL(raw.trim());
    } catch {
        throw new MigrationError("That doesn't look like a database URL", "type");
    }

    const engine = SCHEMES[u.protocol.replace(":", "").toLowerCase()];
    if (!engine) {
        throw new MigrationError(
            "Kiln can move Postgres, MySQL, MongoDB and Redis databases. The URL should start with postgresql://, mysql://, mongodb:// or redis://",
            "type",
        );
    }

    if (/\.railway\.internal$/i.test(u.hostname)) {
        throw new MigrationError(
            "That's Railway's private address, which only works inside Railway. Use the public URL instead (the variable ending in PUBLIC_URL, or the database's Connect tab).",
            "type",
        );
    }
    if (!RAILWAY_HOST.test(u.hostname)) {
        throw new MigrationError(
            "Only Railway databases can be moved for now, and it has to be the public URL (the address ends in .rlwy.net)",
            "type",
        );
    }

    return {
        engine,
        url: u.toString(),
        host: u.hostname,
        port: Number(u.port) || DEFAULT_PORT[engine],
        user: decodeURIComponent(u.username),
        password: decodeURIComponent(u.password),
        database: decodeURIComponent(u.pathname.replace(/^\//, "")),
    };
}

const redact = (text: string, s: Source) => (s.password ? text.split(s.password).join("***") : text);

function friendly(e: unknown): string {
    const m = e instanceof Error ? e.message : String(e);
    if (/password|authenticat|auth failed|WRONGPASS|Access denied|AuthenticationFailed/i.test(m)) {
        return "Railway refused the login, check the password in the URL";
    }
    if (/ENOTFOUND|getaddrinfo/i.test(m)) return "Couldn't find that address, check the URL";
    if (/timeout|timed out|ETIMEDOUT/i.test(m)) {
        return "Couldn't reach it in time. Is the database running, and is its public networking turned on in Railway?";
    }
    if (/ECONNREFUSED|ECONNRESET|closed|refused/i.test(m)) return "The connection was refused. Is the database running?";
    return "Couldn't connect to it. Is the database online?";
}

const within = <T>(p: Promise<T>, ms: number) =>
    Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))]);

export async function inspect(s: Source): Promise<Found> {
    try {
        if (s.engine === "postgres") return await inspectPostgres(s);
        if (s.engine === "mysql") return await inspectMysql(s);
        if (s.engine === "mongo") return await inspectMongo(s);
        return await inspectRedis(s);
    } catch (e) {
        if (e instanceof MigrationError) throw e;
        console.error(`[migrate] couldn't read a ${s.engine} database at ${s.host}:`, redact(e instanceof Error ? e.message : String(e), s));
        throw new MigrationError(friendly(e), "online");
    }
}

async function inspectPostgres(s: Source): Promise<Found> {
    const db = new SQL({ url: s.url, max: 1, connectionTimeout: 10 });
    try {
        const [v] = await within(
            db`SELECT current_setting('server_version_num')::int AS num, current_setting('server_version') AS text`,
            15_000,
        );
        const [size] = await db`SELECT pg_database_size(current_database())::bigint AS bytes`;
        const [t] = await db`
            SELECT count(*)::int AS n, COALESCE(sum(pg_table_size(c.oid)), 0)::bigint AS data
            FROM pg_class c
            JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE c.relkind IN ('r', 'm', 'p')
              AND n.nspname NOT IN ('pg_catalog', 'information_schema')
              AND n.nspname !~ '^pg_toast'
        `;
        return {
            engine: "postgres",
            version: String(v.text).split(" ")[0]!,
            major: Math.floor(Number(v.num) / 10000),
            size_bytes: Number(size.bytes),
            data_bytes: Number(t.data),
            items: Number(t.n),
            items_label: "tables",
        };
    } finally {
        await db.close();
    }
}

async function inspectMysql(s: Source): Promise<Found> {
    const conn = await within(
        mysql.createConnection({
            host: s.host,
            port: s.port,
            user: s.user,
            password: s.password,
            database: s.database || undefined,
            connectTimeout: 10_000,
        }),
        15_000,
    );
    try {
        const [[v]] = (await conn.query("SELECT VERSION() AS v")) as any;
        const [[t]] = (await conn.query(
            `SELECT COUNT(*) AS n, COALESCE(SUM(data_length), 0) AS data, COALESCE(SUM(data_length + index_length), 0) AS total
             FROM information_schema.tables WHERE table_schema = DATABASE()`,
        )) as any;
        return {
            engine: "mysql",
            version: String(v.v),
            major: Number(String(v.v).split(".")[0]),
            size_bytes: Number(t.total),
            data_bytes: Number(t.data),
            items: Number(t.n),
            items_label: "tables",
        };
    } finally {
        await conn.end().catch(() => {});
    }
}

const SYSTEM_DBS = new Set(["admin", "local", "config"]);

async function inspectMongo(s: Source): Promise<Found> {
    const client = new MongoClient(s.url, { serverSelectionTimeoutMS: 12_000 });
    try {
        await within(client.connect(), 15_000);
        const build = await client.db("admin").command({ buildInfo: 1 });

        let names: string[] = [];
        let size = 0;
        try {
            const list = await client.db("admin").admin().listDatabases();
            for (const d of list.databases) {
                if (SYSTEM_DBS.has(d.name)) continue;
                names.push(d.name);
                size += Number(d.sizeOnDisk ?? 0);
            }
        } catch {
            names = [s.database || "test"];
        }

        let collections = 0;
        for (const name of names) {
            const cols = await client.db(name).listCollections({ type: "collection" }).toArray();
            collections += cols.filter((c) => !c.name.startsWith("system.")).length;
        }

        return {
            engine: "mongo",
            version: String(build.version),
            major: Number(String(build.version).split(".")[0]),
            size_bytes: size,
            data_bytes: size,
            items: collections,
            items_label: "collections",
        };
    } finally {
        await client.close().catch(() => {});
    }
}

async function inspectRedis(s: Source): Promise<Found> {
    const r = new Redis(s.url, { connectTimeout: 10_000, maxRetriesPerRequest: 1, lazyConnect: true, retryStrategy: () => null });
    r.on("error", () => {});
    try {
        await within(r.connect(), 15_000);
        const server = await r.info("server");
        const memory = await r.info("memory");
        const keys = await r.dbsize();
        const version = /redis_version:(\S+)/.exec(server)?.[1] ?? "unknown";
        const used = Number(/used_memory:(\d+)/.exec(memory)?.[1] ?? 0);
        return {
            engine: "redis",
            version,
            major: Number(version.split(".")[0]) || 0,
            size_bytes: used,
            data_bytes: used,
            items: keys,
            items_label: "keys",
        };
    } finally {
        r.disconnect();
    }
}

const alive = (ctl: Ctl) => {
    if (ctl.cancelled) throw new MigrationError("Cancelled");
};

async function run(cmd: string[], opts: { env?: Record<string, string | undefined>; ctl?: Ctl } = {}) {
    const proc = Bun.spawn(cmd, { env: opts.env ?? process.env, stdout: "pipe", stderr: "pipe" });
    opts.ctl?.procs.add(proc);
    const [out, err, code] = await Promise.all([
        new Response(proc.stdout as ReadableStream).text(),
        new Response(proc.stderr as ReadableStream).text(),
        proc.exited,
    ]);
    opts.ctl?.procs.delete(proc);
    return { code, out, err };
}

const tail = (text: string) =>
    text
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(-2)
        .join(" ")
        .slice(0, 240);

const countErrors = (text: string) =>
    text.split("\n").filter((l) => /ERROR/i.test(l) && !/schema "public" already exists/i.test(l)).length;

const mb = (n: number) => (n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(2)} GB` : `${(n / 1024 ** 2).toFixed(1)} MB`);

type SinkLike = { write(data: Uint8Array): unknown; flush(): unknown; end(): unknown };

async function pump(
    dump: Subprocess,
    restore: Subprocess,
    onBytes: (n: number) => void,
    ctl: Ctl,
    filter?: (text: string) => string,
) {
    const dumpErr = new Response(dump.stderr as ReadableStream).text();
    const restoreErr = new Response(restore.stderr as ReadableStream).text();

    const reader = (dump.stdout as ReadableStream<Uint8Array>).getReader();
    const sink = restore.stdin as unknown as SinkLike;
    const decoder = new TextDecoder();
    const encoder = new TextEncoder();
    let carry = "";

    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        alive(ctl);

        onBytes(value.byteLength);

        if (filter) {
            carry += decoder.decode(value, { stream: true });
            const cut = carry.lastIndexOf("\n");
            if (cut >= 0) {
                sink.write(encoder.encode(filter(carry.slice(0, cut + 1))));
                carry = carry.slice(cut + 1);
            }
        } else {
            sink.write(value);
        }
        await sink.flush();
    }

    if (filter && carry) sink.write(encoder.encode(filter(carry)));
    await sink.flush();
    await sink.end();

    const [dumpCode, restoreCode] = await Promise.all([dump.exited, restore.exited]);
    alive(ctl);
    return { dumpCode, restoreCode, dumpErr: await dumpErr, restoreErr: await restoreErr };
}

const mongoUrl = (db: DbRow) =>
    `mongodb://${db.username}:${encodeURIComponent(db.password)}@${env.DB_INTERNAL_HOST}:${db.port}/?authSource=admin`;

async function isReady(db: DbRow, engine: Engine): Promise<boolean> {
    try {
        if (engine === "postgres") {
            return (await run(["docker", "exec", db.container, "pg_isready", "-h", "127.0.0.1", "-U", db.username, "-d", "kiln"])).code === 0;
        }
        if (engine === "mysql") {
            const r = await run(
                ["docker", "exec", "-e", "MYSQL_PWD", db.container, "mysql", "-h", "127.0.0.1", "-u", db.username, "-e", "SELECT 1", "kiln"],
                { env: { ...process.env, MYSQL_PWD: db.password } },
            );
            return r.code === 0;
        }
        if (engine === "redis") {
            const r = await run(["docker", "exec", "-e", "REDISCLI_AUTH", db.container, "redis-cli", "ping"], {
                env: { ...process.env, REDISCLI_AUTH: db.password },
            });
            return r.out.trim() === "PONG";
        }

        const client = new MongoClient(mongoUrl(db), { serverSelectionTimeoutMS: 2500 });
        try {
            await client.connect();
            await client.db("admin").command({ ping: 1 });
            return true;
        } finally {
            await client.close().catch(() => {});
        }
    } catch {
        return false;
    }
}

export async function waitReady(db: DbRow, engine: Engine, ctl: Ctl) {
    const until = Date.now() + 150_000;
    while (Date.now() < until) {
        alive(ctl);
        if (await isReady(db, engine)) return;
        await Bun.sleep(2000);
    }
    throw new MigrationError("The new database didn't start in time, please try again");
}

export async function migrateData(
    s: Source,
    found: Found,
    target: DbRow,
    ctl: Ctl,
    report: Report,
): Promise<{ warnings: number }> {
    if (found.engine === "postgres") return migratePostgres(s, found, target, ctl, report);
    if (found.engine === "mysql") return migrateMysql(s, found, target, ctl, report);
    if (found.engine === "mongo") return migrateMongo(s, found, target, ctl, report);
    return migrateRedis(s, found, target, ctl, report);
}

async function migratePostgres(s: Source, found: Found, target: DbRow, ctl: Ctl, report: Report) {
    const image = `postgres:${found.major}-alpine`;

    if ((await run(["docker", "image", "inspect", image], { ctl })).code !== 0) {
        report({ phase: "Getting the right Postgres tools", percent: 5 });
        if ((await run(["docker", "pull", image], { ctl })).code !== 0) {
            throw new MigrationError(`Couldn't download ${image} to read the old database`);
        }
    }

    const names = ["PGHOST", "PGPORT", "PGUSER", "PGPASSWORD", "PGDATABASE", "PGCONNECT_TIMEOUT"];
    const srcEnv = {
        ...process.env,
        PGHOST: s.host,
        PGPORT: String(s.port),
        PGUSER: s.user,
        PGPASSWORD: s.password,
        PGDATABASE: s.database,
        PGCONNECT_TIMEOUT: "20",
    };
    let warnings = 0;

    const section = async (name: "pre-data" | "data" | "post-data", onBytes: (n: number) => void) => {
        alive(ctl);
        const dump = Bun.spawn(
            ["docker", "run", "--rm", "-i", ...names.flatMap((n) => ["-e", n]), image, "pg_dump", "--no-owner", "--no-privileges", `--section=${name}`],
            { env: srcEnv, stdout: "pipe", stderr: "pipe" },
        );
        const restore = Bun.spawn(
            ["docker", "exec", "-i", target.container, "psql", "-U", target.username, "-d", "kiln", "-q"],
            { stdin: "pipe", stdout: "ignore", stderr: "pipe" },
        );
        ctl.procs.add(dump);
        ctl.procs.add(restore);

        const r = await pump(dump, restore, onBytes, ctl);

        ctl.procs.delete(dump);
        ctl.procs.delete(restore);

        if (r.dumpCode !== 0) throw new MigrationError(`Reading the old database failed: ${redact(tail(r.dumpErr), s)}`);
        warnings += countErrors(r.restoreErr);
    };

    report({ phase: "Copying the structure", percent: 6 });
    await section("pre-data", () => {});

    const estimate = Math.max(found.data_bytes, 1);
    let copied = 0;
    await section("data", (n) => {
        copied += n;
        const ratio = Math.min(0.97, copied / estimate);
        report({ phase: "Copying your data", percent: 8 + ratio * 82, detail: `${mb(copied)} copied` });
    });

    report({ phase: "Building indexes and constraints", percent: 92 });
    await section("post-data", () => {});

    return { warnings };
}

const stripDefiners = (text: string) =>
    text.replace(/\/\*!\d+\s+DEFINER=`[^`]*`@`[^`]*`\s*\*\//g, "").replace(/\sDEFINER=`[^`]*`@`[^`]*`/g, "");

async function migrateMysql(s: Source, found: Found, target: DbRow, ctl: Ctl, report: Report) {
    report({ phase: "Copying your data", percent: 6 });

    const dump = Bun.spawn(
        [
            "docker", "exec", "-e", "MYSQL_PWD", target.container,
            "mysqldump", "-h", s.host, "-P", String(s.port), "-u", s.user,
            "--single-transaction", "--quick", "--routines", "--triggers", "--events",
            "--no-tablespaces", "--hex-blob", "--set-gtid-purged=OFF", "--skip-comments",
            s.database,
        ],
        { env: { ...process.env, MYSQL_PWD: s.password }, stdout: "pipe", stderr: "pipe" },
    );
    const restore = Bun.spawn(["docker", "exec", "-i", "-e", "MYSQL_PWD", target.container, "mysql", "-u", target.username, "kiln"], {
        env: { ...process.env, MYSQL_PWD: target.password },
        stdin: "pipe",
        stdout: "ignore",
        stderr: "pipe",
    });
    ctl.procs.add(dump);
    ctl.procs.add(restore);

    const estimate = Math.max(found.data_bytes, 1);
    let copied = 0;
    const r = await pump(
        dump,
        restore,
        (n) => {
            copied += n;
            const ratio = Math.min(0.97, copied / estimate);
            report({ phase: "Copying your data", percent: 8 + ratio * 88, detail: `${mb(copied)} copied` });
        },
        ctl,
        stripDefiners,
    );

    ctl.procs.delete(dump);
    ctl.procs.delete(restore);

    if (r.dumpCode !== 0) throw new MigrationError(`Reading the old database failed: ${redact(tail(r.dumpErr), s)}`);
    return { warnings: countErrors(r.restoreErr) };
}

async function migrateMongo(s: Source, found: Found, target: DbRow, ctl: Ctl, report: Report) {
    const from = new MongoClient(s.url, { serverSelectionTimeoutMS: 15_000 });
    const to = new MongoClient(mongoUrl(target), { serverSelectionTimeoutMS: 20_000 });
    let warnings = 0;

    try {
        await from.connect();
        await to.connect();

        let names: string[] = [];
        try {
            names = (await from.db("admin").admin().listDatabases()).databases.map((d) => d.name).filter((n) => !SYSTEM_DBS.has(n));
        } catch {
            names = [s.database || "test"];
        }

        const plan: { db: string; name: string; count: number }[] = [];
        for (const db of names) {
            for (const c of await from.db(db).listCollections({ type: "collection" }).toArray()) {
                if (c.name.startsWith("system.")) continue;
                plan.push({ db, name: c.name, count: await from.db(db).collection(c.name).estimatedDocumentCount() });
            }
        }

        const total = Math.max(1, plan.reduce((sum, p) => sum + p.count, 0));
        let done = 0;

        for (const p of plan) {
            const src = from.db(p.db).collection(p.name);
            const dst = to.db(p.db).collection(p.name);

            let batch: any[] = [];
            const flush = async () => {
                if (batch.length === 0) return;
                try {
                    await dst.insertMany(batch, { ordered: false });
                } catch {
                    warnings++;
                }
                done += batch.length;
                batch = [];
                const ratio = Math.min(0.97, done / total);
                report({
                    phase: "Copying your data",
                    percent: 6 + ratio * 90,
                    detail: `${done.toLocaleString()} of ${total.toLocaleString()} documents`,
                });
            };

            for await (const doc of src.find({}, { batchSize: 1000 })) {
                alive(ctl);
                batch.push(doc);
                if (batch.length >= 1000) await flush();
            }
            await flush();

            const indexes = (await src.indexes()).filter((i: any) => i.name !== "_id_");
            if (indexes.length) {
                try {
                    await dst.createIndexes(indexes.map(({ v: _v, ns: _ns, ...spec }: any) => spec));
                } catch {
                    warnings++;
                }
            }
        }
        return { warnings };
    } finally {
        await from.close().catch(() => {});
        await to.close().catch(() => {});
    }
}

/* Redis: every key goes across with DUMP and RESTORE, so each type and its expiry arrive exactly */
async function migrateRedis(s: Source, found: Found, target: DbRow, ctl: Ctl, report: Report) {
    const from = new Redis(s.url, { connectTimeout: 15_000, maxRetriesPerRequest: 2, lazyConnect: true });
    const to = new Redis({
        host: env.DB_INTERNAL_HOST,
        port: target.port,
        password: target.password,
        connectTimeout: 15_000,
        maxRetriesPerRequest: 2,
        lazyConnect: true,
    });
    from.on("error", () => {});
    to.on("error", () => {});

    let warnings = 0;
    try {
        await from.connect();
        await to.connect();

        const total = Math.max(1, await from.dbsize());
        let done = 0;

        for await (const keys of from.scanStream({ count: 500 }) as AsyncIterable<string[]>) {
            alive(ctl);
            if (keys.length === 0) continue;

            const read = from.pipeline();
            for (const k of keys) {
                (read as any).dumpBuffer(k);
                read.pttl(k);
            }
            const got = (await read.exec()) ?? [];

            const write = to.pipeline();
            keys.forEach((k, i) => {
                const dump = got[i * 2]?.[1] as Buffer | null;
                const ttl = Number(got[i * 2 + 1]?.[1] ?? -1);
                if (dump) (write as any).restore(k, ttl > 0 ? ttl : 0, dump, "REPLACE");
            });
            const results = (await write.exec()) ?? [];
            warnings += results.filter(([e]) => e).length;

            done += keys.length;
            const ratio = Math.min(0.97, done / total);
            report({
                phase: "Copying your data",
                percent: 6 + ratio * 90,
                detail: `${done.toLocaleString()} of ${total.toLocaleString()} keys`,
            });
        }
        return { warnings };
    } finally {
        from.disconnect();
        to.disconnect();
    }
}
