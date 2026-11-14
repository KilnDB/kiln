import { sql } from "../db";
import {
    connectionString,
    removeContainer,
    renameContainer,
    restartContainer,
    startContainer,
    stopContainer,
    type DbRow,
} from "./databases";
import { QueryError, runQuery, toJson } from "./dbquery";

export const ID_RE = /^[a-z0-9][a-z0-9-]{2,31}$/;
export const NAME_RE = /^[a-zA-Z0-9 _.-]{1,40}$/;

export const err = (error: string, status: number, detail?: string) =>
    Response.json(detail ? { error, detail } : { error }, { status });

export async function getDbById(id: string): Promise<DbRow | null> {
    if (!ID_RE.test(id)) return null;
    const [row] = await sql`SELECT * FROM databases WHERE id = ${id}`;
    return row ?? null;
}

export async function getOwnedDb(id: string, userId: string): Promise<DbRow | null> {
    if (!ID_RE.test(id)) return null;
    const [row] = await sql`
        SELECT * FROM databases WHERE id = ${id} AND user_id = ${userId}
    `;
    return row ?? null;
}

export function dbView(row: DbRow, withSecrets = false) {
    const base = {
        id: row.id,
        name: row.name,
        type: row.type,
        status: row.status,
        port: row.port,
        created_at: row.created_at,
    };
    if (!withSecrets) return base;
    return {
        ...base,
        username: row.username,
        password: row.type === "sqlite" ? undefined : row.password,
        connection: connectionString(row),
    };
}

export async function setDbStatus(id: string, status: string) {
    await sql`UPDATE databases SET status = ${status} WHERE id = ${id}`;
}

export type DbAction = "start" | "pause" | "restart";

const ACTIONS = {
    start: { run: startContainer, status: "running" },
    pause: { run: stopContainer, status: "paused" },
    restart: { run: restartContainer, status: "running" },
} as const;

export async function lifecycleDb(row: DbRow, action: DbAction) {
    const { run, status } = ACTIONS[action];
    try {
        await run(row.container);
    } catch (e) {
        console.error("Docker action failed:", e);
        return err("Container action failed", 502, e instanceof Error ? e.message : undefined);
    }
    await setDbStatus(row.id, status);
    return Response.json({ id: row.id, status });
}

export async function editDb(row: DbRow, rawBody: unknown) {
    const body = rawBody as { name?: unknown; id?: unknown } | null;
    if (!body || (body.name === undefined && body.id === undefined)) {
        return err("Provide a 'name' and/or 'id'", 400);
    }

    let name = row.name;
    if (body.name !== undefined) {
        name = typeof body.name === "string" ? body.name.trim() : "";
        if (!NAME_RE.test(name)) return err("Invalid name", 400);
        const [dup] = await sql`
            SELECT 1 FROM databases
            WHERE user_id = ${row.user_id} AND name = ${name} AND id != ${row.id}
        `;
        if (dup) return err("That account already has a database with that name", 409);
    }

    let id = row.id;
    let container = row.container;
    if (body.id !== undefined) {
        id = typeof body.id === "string" ? body.id.toLowerCase() : "";
        if (!ID_RE.test(id)) return err("id must be 3-32 chars: a-z, 0-9, -", 400);
        if (id !== row.id) {
            const [taken] = await sql`SELECT 1 FROM databases WHERE id = ${id}`;
            if (taken) return err("That id is already taken", 409);
            container = `kiln-db-${id}`;
        }
    }

    const renamed = container !== row.container;
    try {
        if (renamed) await renameContainer(row.container, container);
        await sql`
            UPDATE databases SET id = ${id}, name = ${name}, container = ${container}
            WHERE id = ${row.id}
        `;
    } catch (e) {
        if (renamed) await renameContainer(container, row.container).catch(() => {});
        console.error("Edit failed:", e);
        return err("Edit failed", 502, e instanceof Error ? e.message : undefined);
    }

    const updated = await getDbById(id);
    return Response.json({ database: dbView(updated!, true) });
}

export async function deleteDb(row: DbRow) {
    try {
        await removeContainer(row.container, row.volume);
    } catch (e) {
        console.error("Failed to remove database container:", e);
        return err("Container removal failed", 502, e instanceof Error ? e.message : undefined);
    }
    await sql`DELETE FROM databases WHERE id = ${row.id}`;
    return new Response(null, { status: 204 });
}

export async function queryDb(row: DbRow, body: unknown) {
    if (row.status !== "running") return err(`Database is ${row.status}`, 409);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        return err("Expected a JSON object body", 400);
    }

    try {
        const result = await runQuery(row, body as Record<string, unknown>);
        return new Response(toJson(result), {
            headers: { "Content-Type": "application/json" },
        });
    } catch (e) {
        if (!(e instanceof QueryError)) console.error("Query failed:", e);
        return err("Query failed", 400, e instanceof Error ? e.message : undefined);
    }
}