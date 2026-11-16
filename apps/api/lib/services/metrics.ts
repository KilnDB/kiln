import { RedisClient, SQL } from "bun";
import { MongoClient } from "mongodb";
import { sql } from "../db";
import { env } from "../env";
import { containerStats, cpuLimit, deltas } from "./dockerstats";
import mysql from "mysql2/promise";

const KEEP_DAYS = 7;

const RANGES: Record<string, { ms: number; step: number }> = {
    "1h": { ms: 3_600_000, step: 60_000 },
    "6h": { ms: 6 * 3_600_000, step: 300_000 },
    "24h": { ms: 24 * 3_600_000, step: 900_000 },
    "7d": { ms: 7 * 86_400_000, step: 7_200_000 },
};

export const isRange = (r: string) => r in RANGES;

const num = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));
const col = (rows: any[], key: string) => rows.map((r) => num(r[key]));

const firstPositive = (rows: any[], key: string): number | null =>
    rows.map((r) => num(r[key])).find((v): v is number => v !== null && v > 0) ?? null;

function frame(range: string) {
    const { ms, step } = RANGES[range]!;
    const end = Math.ceil(Date.now() / step) * step;
    const start = end - ms;
    return { start, end, step, seconds: step / 1000, times: Array.from({ length: ms / step }, (_, i) => start + i * step) };
}

const bounds = (f: ReturnType<typeof frame>) => ({
    from: f.start / 1000,
    last: (f.end - f.step) / 1000,
    every: `${f.seconds} seconds`,
});

export async function appSeries(appId: string, range: string) {
    const f = frame(range);
    const b = bounds(f);
    const rows = await sql`
        SELECT g.t,
               sum((s.data->>'requests')::float8) / (${f.seconds}::float8 / 60) AS requests,
               sum((s.data->>'errors')::float8) / (${f.seconds}::float8 / 60) AS errors,
               sum((s.data->>'bytes_in')::float8) / ${f.seconds}::float8 AS bytes_in,
               sum((s.data->>'bytes_out')::float8) / ${f.seconds}::float8 AS bytes_out,
               sum((s.data->>'lat_sum')::float8) / nullif(sum((s.data->>'requests')::float8), 0) AS lat_avg,
               max((s.data->>'lat_p95')::float8) FILTER (WHERE (s.data->>'requests')::float8 > 0) AS lat_p95,
               avg((s.data->>'cpu')::float8) * 100 AS cpu,
               avg((s.data->>'mem')::float8) AS mem,
               max((s.data->>'mem_limit')::float8) AS mem_limit,
               max((s.data->>'cpu_limit')::float8) * 100 AS cpu_limit
        FROM generate_series(to_timestamp(${b.from}::float8), to_timestamp(${b.last}::float8), ${b.every}::interval) AS g(t)
        LEFT JOIN app_metrics s
               ON s.app_id = ${appId} AND s.ts >= g.t AND s.ts < g.t + ${b.every}::interval
        GROUP BY g.t
        ORDER BY g.t
    `;

    return {
        range,
        step: f.seconds,
        times: f.times,
        series: {
            requests: col(rows, "requests"),
            errors: col(rows, "errors"),
            bytes_in: col(rows, "bytes_in"),
            bytes_out: col(rows, "bytes_out"),
            lat_avg: col(rows, "lat_avg"),
            lat_p95: col(rows, "lat_p95"),
            cpu: col(rows, "cpu"),
            mem: col(rows, "mem"),
        },
        limits: { mem: firstPositive(rows, "mem_limit"), cpu: firstPositive(rows, "cpu_limit") },
    };
}

export async function dbSeries(dbId: string, range: string) {
    const f = frame(range);
    const b = bounds(f);
    const rows = await sql`
        SELECT g.t,
               avg((s.data->>'cpu')::float8) * 100 AS cpu,
               avg((s.data->>'mem')::float8) AS mem,
               max((s.data->>'mem_limit')::float8) AS mem_limit,
               max((s.data->>'cpu_limit')::float8) * 100 AS cpu_limit,
               sum((s.data->>'bytes_in')::float8) / ${f.seconds}::float8 AS bytes_in,
               sum((s.data->>'bytes_out')::float8) / ${f.seconds}::float8 AS bytes_out,
               avg((s.data->>'connections')::float8) AS connections,
               max((s.data->>'disk')::float8) AS disk
        FROM generate_series(to_timestamp(${b.from}::float8), to_timestamp(${b.last}::float8), ${b.every}::interval) AS g(t)
        LEFT JOIN db_metrics s
               ON s.db_id = ${dbId} AND s.ts >= g.t AND s.ts < g.t + ${b.every}::interval
        GROUP BY g.t
        ORDER BY g.t
    `;

    return {
        range,
        step: f.seconds,
        times: f.times,
        series: {
            cpu: col(rows, "cpu"),
            mem: col(rows, "mem"),
            bytes_in: col(rows, "bytes_in"),
            bytes_out: col(rows, "bytes_out"),
            connections: col(rows, "connections"),
            disk: col(rows, "disk"),
        },
        limits: { mem: firstPositive(rows, "mem_limit"), cpu: firstPositive(rows, "cpu_limit") },
    };
}

const APP_KEYS = ["requests", "errors", "client_errors", "bytes_in", "bytes_out", "lat_sum", "lat_p95", "cpu", "mem", "mem_limit", "cpu_limit"];

export async function saveAppSamples(samples: { app?: unknown; data?: unknown }[]) {
    for (const s of samples.slice(0, 500)) {
        if (typeof s.app !== "string" || !/^[a-f0-9]{16}$/.test(s.app)) continue;

        const data: Record<string, number> = {};
        for (const k of APP_KEYS) {
            const v = Number((s.data as Record<string, unknown> | undefined)?.[k]);
            if (Number.isFinite(v) && v >= 0) data[k] = v;
        }

        await sql`
            INSERT INTO app_metrics (app_id, ts, data)
            SELECT id, date_trunc('minute', now() - interval '30 seconds'), ${JSON.stringify(data)}::text::jsonb
            FROM apps WHERE id = ${s.app}
            ON CONFLICT (app_id, ts) DO UPDATE SET data = EXCLUDED.data
        `;
    }
}

const MOUNT: Record<string, string> = {
    postgres: "/var/lib/postgresql/data",
    redis: "/data",
    mongo: "/data/db",
    sqlite: "/var/lib/sqld",
    mysql: "/var/lib/mysql",
    clickhouse: "/var/lib/clickhouse",
};

type Row = { id: string; type: string; container: string; username: string; password: string; port: number };

const lastDisk = new Map<string, number>();
let round = 0;

const within = <T>(p: Promise<T>, ms: number) =>
    Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))]);

async function diskBytes(row: Row): Promise<number | null> {
    try {
        const proc = Bun.spawn(["docker", "exec", row.container, "du", "-sk", MOUNT[row.type] ?? "/"], {
            stdout: "pipe",
            stderr: "ignore",
        });
        const timer = setTimeout(() => proc.kill(), 20_000);
        const out = await new Response(proc.stdout).text();
        clearTimeout(timer);
        const kb = Number(out.split(/\s/)[0]);
        return Number.isFinite(kb) ? kb * 1024 : null;
    } catch {
        return null;
    }
}

async function connectionCount(row: Row): Promise<number | null> {
    const host = env.DB_INTERNAL_HOST;
    try {
        if (row.type === "postgres") {
            const db = new SQL({
                url: `postgres://${row.username}:${row.password}@${host}:${row.port}/kiln`,
                max: 1,
                connectionTimeout: 3,
            });
            try {
                const [r] = await within(db`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = 'kiln'`, 5000);
                return Math.max(0, Number(r.n) - 1);
            } finally {
                await db.close();
            }
        }

        if (row.type === "redis") {
            const client = new RedisClient(`redis://:${row.password}@${host}:${row.port}`);
            try {
                await within(client.connect(), 4000);
                const info = String(await within(client.send("INFO", ["clients"]), 4000));
                const m = /connected_clients:(\d+)/.exec(info);
                return m ? Math.max(0, Number(m[1]) - 1) : null;
            } finally {
                client.close();
            }
        }

        if (row.type === "mongo") {
            const client = new MongoClient(
                `mongodb://${row.username}:${encodeURIComponent(row.password)}@${host}:${row.port}/?authSource=admin`,
                { serverSelectionTimeoutMS: 3000 },
            );
            try {
                await within(client.connect(), 5000);
                const status = await within(client.db("admin").command({ serverStatus: 1 }), 5000);
                return Math.max(0, Number(status.connections?.current ?? 1) - 1);
            } finally {
                await client.close();
            }
        }
        if (row.type === "mysql") {
            const conn = await within(
                mysql.createConnection({ host, port: row.port, user: row.username, password: row.password, connectTimeout: 4000 }),
                5000,
            );
            try {
                const [rows] = await within(conn.query("SHOW STATUS LIKE 'Threads_connected'"), 4000);
                return Math.max(0, Number((rows as { Value: string }[])[0]?.Value ?? 1) - 1);
            } finally {
                await conn.end().catch(() => {});
            }
        }

        if (row.type === "clickhouse") {
            const sqlText =
                "SELECT sum(value) FROM system.metrics WHERE metric IN ('TCPConnection','HTTPConnection','MySQLConnection','PostgreSQLConnection')";
            const res = await within(
                fetch(`http://${host}:${row.port}/?query=${encodeURIComponent(sqlText)}`, {
                    headers: { "X-ClickHouse-User": row.username, "X-ClickHouse-Key": row.password },
                }),
                5000,
            );
            if (!res.ok) return null;
            return Math.max(0, Number((await res.text()).trim()) - 1);
        }
    } catch {}
    return null;
}

async function sampleDatabase(row: Row) {
    const stats = await containerStats(row.container);
    if (!stats) return;

    const d = deltas(`db:${row.id}`, stats);
    const cpus = await cpuLimit(row.container, stats.id);

    if (round % 5 === 1 || !lastDisk.has(row.id)) {
        const bytes = await diskBytes(row);
        if (bytes !== null) lastDisk.set(row.id, bytes);
    }

    const connections = await connectionCount(row);
    const disk = lastDisk.get(row.id);

    const data = {
        mem: stats.mem,
        mem_limit: stats.memLimit,
        cpu_limit: cpus,
        ...(d ? { cpu: d.cpu, bytes_in: d.rx, bytes_out: d.tx } : {}),
        ...(connections !== null ? { connections } : {}),
        ...(disk !== undefined ? { disk } : {}),
    };

    await sql`
        INSERT INTO db_metrics (db_id, ts, data)
        VALUES (${row.id}, date_trunc('minute', now() - interval '30 seconds'), ${JSON.stringify(data)}::text::jsonb)
        ON CONFLICT (db_id, ts) DO NOTHING
    `;
}

async function sampleDatabases() {
    round++;
    const rows = (await sql`
        SELECT id, type, container, username, password, port FROM databases WHERE status = 'running'
    `) as Row[];

    for (let i = 0; i < rows.length; i += 8) {
        await Promise.all(
            rows.slice(i, i + 8).map((row) =>
                sampleDatabase(row).catch((e) => console.error(`[metrics] ${row.id}:`, e instanceof Error ? e.message : e)),
            ),
        );
    }
}

export async function pruneMetrics() {
    try {
        await sql`DELETE FROM app_metrics WHERE ts < now() - ${KEEP_DAYS} * interval '1 day'`;
        await sql`DELETE FROM db_metrics WHERE ts < now() - ${KEEP_DAYS} * interval '1 day'`;
    } catch (e) {
        console.error("Couldn't prune metrics:", e);
    }
}

export function startMetrics() {
    let busy = false;
    const tick = async () => {
        if (busy) return;
        busy = true;
        try {
            await sampleDatabases();
        } catch (e) {
            console.error("[metrics] collection failed:", e);
        } finally {
            busy = false;
        }
    };

    setTimeout(() => {
        void tick();
        setInterval(tick, 60_000);
    }, 60_000 - (Date.now() % 60_000) + 2_000);

    setTimeout(pruneMetrics, 90_000);
    setInterval(pruneMetrics, 24 * 60 * 60 * 1000);
}
