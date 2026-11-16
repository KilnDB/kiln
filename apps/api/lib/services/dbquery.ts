import { SQL, RedisClient } from "bun";
import { MongoClient } from "mongodb";
import { createClient } from "@libsql/client";
import { env } from "../env";
import type { DbRow } from "./databases";
import { sqliteToken } from "./sqldauth";
import mysql from "mysql2/promise";

export class QueryError extends Error {}

const MAX_ROWS = 1000;
const TIMEOUT_MS = 15_000;
const HOST = env.DB_INTERNAL_HOST;

type Body = Record<string, unknown>;

function withTimeout<T>(promise: Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout>;
    const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new QueryError("Query timed out")), TIMEOUT_MS);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function str(value: unknown, field: string): string {
    if (typeof value !== "string" || !value.trim() || value.length > 100_000) {
        throw new QueryError(`'${field}' must be a non-empty string`);
    }
    return value;
}

function arr(value: unknown, field: string): unknown[] {
    if (value === undefined) return [];
    if (!Array.isArray(value)) throw new QueryError(`'${field}' must be an array`);
    return value;
}

function obj(value: unknown, field: string, required = false): Record<string, any> {
    if (value === undefined && !required) return {};
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new QueryError(`'${field}' must be an object`);
    }
    return value as Record<string, any>;
}

export function toJson(data: unknown): string {
    return JSON.stringify(data, (_key, value) => {
        if (typeof value === "bigint") return value.toString();
        if (value instanceof ArrayBuffer) return Buffer.from(value).toString("base64");
        if (value instanceof Uint8Array) return Buffer.from(value).toString("base64");
        return value;
    });
}

async function queryPostgres(db: DbRow, body: Body) {
    const text = str(body.sql, "sql");
    const params = arr(body.params, "params");

    const client = new SQL({
        url: `postgres://${db.username}:${db.password}@${HOST}:${db.port}/kiln`,
        max: 1,
    });
    try {
        const result = await withTimeout(client.unsafe(text, params as any[]));
        const rows = Array.from(result as ArrayLike<unknown>);
        return {
            rows: rows.slice(0, MAX_ROWS),
            count: rows.length,
            truncated: rows.length > MAX_ROWS,
            affected: (result as { count?: number }).count ?? null,
        };
    } finally {
        await client.close().catch(() => {});
    }
}

async function querySqlite(db: DbRow, body: Body) {
    const text = str(body.sql, "sql");
    const args = arr(body.params, "params") as any[];

    const client = createClient({ url: `http://${HOST}:${db.port}`, authToken: sqliteToken(db.password) });
    try {
        const res = await withTimeout(client.execute({ sql: text, args }));
        const rows = res.rows
            .slice(0, MAX_ROWS)
            .map((r) => Object.fromEntries(res.columns.map((c, i) => [c, r[i]])));
        return {
            columns: res.columns,
            rows,
            count: res.rows.length,
            truncated: res.rows.length > MAX_ROWS,
            rowsAffected: res.rowsAffected,
            lastInsertRowid: res.lastInsertRowid ?? null,
        };
    } finally {
        client.close();
    }
}

const REDIS_BLOCKED = new Set([
    "shutdown", "config", "debug", "module", "replicaof", "slaveof",
    "monitor", "subscribe", "psubscribe", "save", "bgsave",
]);

async function queryRedis(db: DbRow, body: Body) {
    const cmd = body.command;
    if (
        !Array.isArray(cmd) ||
        cmd.length === 0 ||
        !cmd.every((x) => typeof x === "string" || typeof x === "number")
    ) {
        throw new QueryError(`'command' must be a non-empty array like ["SET","key","value"]`);
    }
    const [name, ...args] = cmd.map(String) as [string, ...string[]];
    if (REDIS_BLOCKED.has(name.toLowerCase())) {
        throw new QueryError(`${name.toUpperCase()} is not allowed`);
    }

    const client = new RedisClient(`redis://default:${db.password}@${HOST}:${db.port}`);
    try {
        await withTimeout(client.connect());
        const result = await withTimeout(client.send(name.toUpperCase(), args));
        return { result };
    } finally {
        client.close();
    }
}

const COLLECTION_RE = /^[a-zA-Z0-9_.-]{1,64}$/;
const MONGO_OPS = [
    "find", "insertOne", "insertMany", "updateOne", "updateMany",
    "deleteOne", "deleteMany", "countDocuments", "aggregate",
] as const;

async function queryMongo(db: DbRow, body: Body) {
    const collection = body.collection;
    const op = body.op as (typeof MONGO_OPS)[number];
    if (typeof collection !== "string" || !COLLECTION_RE.test(collection)) {
        throw new QueryError("Invalid 'collection'");
    }
    if (!MONGO_OPS.includes(op)) {
        throw new QueryError(`'op' must be one of: ${MONGO_OPS.join(", ")}`);
    }

    const client = new MongoClient(
        `mongodb://${db.username}:${db.password}@${HOST}:${db.port}/?authSource=admin`,
        { serverSelectionTimeoutMS: 5000 },
    );
    try {
        await withTimeout(client.connect());
        const col = client.db("kiln").collection(collection);

        switch (op) {
            case "find": {
                const limit = Math.min(Math.max(Number(body.limit) || 100, 1), MAX_ROWS);
                const cursor = col.find(obj(body.filter, "filter")).limit(limit);
                if (body.sort !== undefined) cursor.sort(obj(body.sort, "sort") as any);
                return { result: await withTimeout(cursor.toArray()) };
            }
            case "countDocuments":
                return { result: await withTimeout(col.countDocuments(obj(body.filter, "filter"))) };
            case "aggregate":
                return {
                    result: await withTimeout(
                        col.aggregate(arr(body.pipeline, "pipeline") as any[]).limit(MAX_ROWS).toArray(),
                    ),
                };
            case "insertOne":
                return { result: await withTimeout(col.insertOne(obj(body.document, "document", true))) };
            case "insertMany": {
                const docs = arr(body.documents, "documents");
                if (docs.length === 0) throw new QueryError("'documents' must not be empty");
                return { result: await withTimeout(col.insertMany(docs as any[])) };
            }
            case "updateOne":
                return {
                    result: await withTimeout(
                        col.updateOne(obj(body.filter, "filter"), obj(body.update, "update", true)),
                    ),
                };
            case "updateMany":
                return {
                    result: await withTimeout(
                        col.updateMany(obj(body.filter, "filter"), obj(body.update, "update", true)),
                    ),
                };
            case "deleteOne":
                return { result: await withTimeout(col.deleteOne(obj(body.filter, "filter"))) };
            case "deleteMany":
                return { result: await withTimeout(col.deleteMany(obj(body.filter, "filter"))) };
        }
    } finally {
        await client.close().catch(() => {});
    }
}

async function queryMysql(db: DbRow, body: Body) {
    const text = str(body.sql, "sql");
    const params = arr(body.params, "params");

    const conn = await withTimeout(
        mysql.createConnection({
            host: HOST,
            port: db.port,
            user: db.username,
            password: db.password,
            database: "kiln",
            connectTimeout: 5000,
            supportBigNumbers: true,
            bigNumberStrings: true,
            dateStrings: true,
        }),
    );
    try {
        const [result, fields] = await withTimeout(
            conn.query({ sql: text, values: params as any[], timeout: TIMEOUT_MS }),
        );

        if (Array.isArray(result)) {
            const rows = result as Record<string, unknown>[];
            return {
                columns: (fields as { name: string }[] | undefined)?.map((f) => f.name) ?? [],
                rows: rows.slice(0, MAX_ROWS),
                count: rows.length,
                truncated: rows.length > MAX_ROWS,
            };
        }

        const info = result as { affectedRows?: number; insertId?: number | string };
        return {
            rows: [],
            count: 0,
            truncated: false,
            affected: info.affectedRows ?? null,
            lastInsertId: info.insertId ?? null,
        };
    } finally {
        await conn.end().catch(() => {});
    }
}

async function queryClickhouse(db: DbRow, body: Body) {
    const text = str(body.sql, "sql");
    if (Array.isArray(body.params)) {
        throw new QueryError(
            'ClickHouse takes named parameters: use {id:UInt32} in the SQL and send params as an object like { "id": 5 }',
        );
    }
    const params = obj(body.params, "params");

    const url = new URL(`http://${HOST}:${db.port}/`);
    url.searchParams.set("database", "kiln");
    url.searchParams.set("default_format", "JSON");
    url.searchParams.set("max_result_rows", String(MAX_ROWS + 1));
    url.searchParams.set("result_overflow_mode", "break");
    url.searchParams.set("max_execution_time", String(TIMEOUT_MS / 1000));
    for (const [key, value] of Object.entries(params)) {
        if (!/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(key)) throw new QueryError(`Bad parameter name '${key}'`);
        url.searchParams.set(`param_${key}`, typeof value === "string" ? value : JSON.stringify(value));
    }

    const res = await withTimeout(
        fetch(url, {
            method: "POST",
            headers: { "X-ClickHouse-User": db.username, "X-ClickHouse-Key": db.password },
            body: text,
            signal: AbortSignal.timeout(TIMEOUT_MS),
        }),
    );
    const out = await res.text();
    if (!res.ok) throw new QueryError(out.trim().slice(0, 500) || `ClickHouse answered ${res.status}`);
    if (!out.trim()) return { columns: [], rows: [], count: 0, truncated: false };

    let parsed: { meta?: { name: string }[]; data?: Record<string, unknown>[]; statistics?: unknown };
    try {
        parsed = JSON.parse(out);
    } catch {
        return { result: out.slice(0, 100_000) };
    }

    const data = parsed.data ?? [];
    return {
        columns: parsed.meta?.map((m) => m.name) ?? [],
        rows: data.slice(0, MAX_ROWS),
        count: data.length,
        truncated: data.length > MAX_ROWS,
        statistics: parsed.statistics,
    };
}

export async function runQuery(db: DbRow, body: Body) {
    switch (db.type) {
        case "postgres": return queryPostgres(db, body);
        case "sqlite": return querySqlite(db, body);
        case "redis": return queryRedis(db, body);
        case "mongo": return queryMongo(db, body);
        case "mysql": return queryMysql(db, body);
        case "clickhouse": return queryClickhouse(db, body);
    }
}