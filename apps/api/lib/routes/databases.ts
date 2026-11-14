import { sql } from "../db";
import type { Handler } from "../http";
import {
    DB_TYPES,
    PORT_MAX,
    PORT_MIN,
    removeContainer,
    runContainer,
    type DbRow,
    type DbType,
} from "../services/databases";
import {
    NAME_RE,
    dbView,
    deleteDb,
    editDb,
    err,
    lifecycleDb,
    queryDb,
    setDbStatus,
    type DbAction,
} from "../services/dbops";
import { authed, withAccess, type AccessRow } from "../services/access";
import { checkCount } from "../services/limits";
import { newSqliteSecret } from "../services/sqldauth";

const newId = () => Buffer.from(crypto.getRandomValues(new Uint8Array(5))).toString("hex");
const newPassword = () => Buffer.from(crypto.getRandomValues(new Uint8Array(18))).toString("base64url");

async function pickPort(): Promise<number> {
    const rows = await sql`SELECT port FROM databases`;
    const used = new Set<number>(rows.map((r: { port: number }) => r.port));
    for (let i = 0; i < 200; i++) {
        const port = PORT_MIN + Math.floor(Math.random() * (PORT_MAX - PORT_MIN + 1));
        if (!used.has(port)) return port;
    }
    throw new Error("No free database ports");
}

const withRole = (row: AccessRow, withSecrets = false) => ({
    ...dbView(row, withSecrets),
    role: row.access_role,
    owner: row.owner_username,
});

const lifecycle = (action: DbAction): Handler =>
    withAccess("member", true, (row) => lifecycleDb(row, action));

export const databasesRoutes: Record<string, Handler> = {
    "GET /db": async (req) => {
        const user = await authed(req, false);
        if (user instanceof Response) return user;

        const rows = await sql`
            SELECT d.*, o.username AS owner_username,
                   CASE WHEN d.user_id = ${user.id} THEN 'owner' ELSE m.role END AS access_role
            FROM databases d
            JOIN users o ON o.id = d.user_id
            LEFT JOIN database_members m ON m.db_id = d.id AND m.user_id = ${user.id}
            WHERE d.user_id = ${user.id}
               OR (m.user_id IS NOT NULL AND o.role IS DISTINCT FROM 'banned')
            ORDER BY d.created_at DESC
        `;
        return Response.json({ databases: rows.map((r: AccessRow) => withRole(r)) });
    },

    "GET /db/:id": withAccess("member", false, (row) =>
        Response.json({
            database: withRole(row, true),
            owner: { id: row.user_id, username: row.owner_username },
        }),
    ),

    "POST /db/create": async (req) => {
        const user = await authed(req, true);
        if (user instanceof Response) return user;

        const body = (await req.json().catch(() => null)) as { name?: unknown; type?: unknown } | null;
        const name = typeof body?.name === "string" ? body.name.trim() : "";
        const type = body?.type as DbType;

        if (!NAME_RE.test(name)) return err("Invalid name", 400);
        if (!DB_TYPES.includes(type)) {
            return err(`type must be one of: ${DB_TYPES.join(", ")}`, 400);
        }

        const [dup] = await sql`
            SELECT 1 FROM databases WHERE user_id = ${user.id} AND name = ${name}
        `;
        if (dup) return err("You already have a database with that name", 409);

        const blocked = await checkCount(user.id, "databases");
        if (blocked) return blocked;

        const id = newId();
        const port = await pickPort();
        const password = type === "sqlite" ? newSqliteSecret() : newPassword();

        const [row] = (await sql`
            INSERT INTO databases (id, user_id, name, type, container, volume, port, username, password, status)
            VALUES (${id}, ${user.id}, ${name}, ${type}, ${`kiln-db-${id}`}, ${`kiln-vol-${id}`},
                    ${port}, ${"kiln"}, ${password}, ${"creating"})
            RETURNING *
        `) as DbRow[];

        try {
            await runContainer(row!);
        } catch (e) {
            console.error("Failed to start database container:", e);
            await removeContainer(row!.container, row!.volume).catch(() => {});
            await sql`DELETE FROM databases WHERE id = ${id}`;
            return err("Failed to start database", 502, e instanceof Error ? e.message : undefined);
        }

        await setDbStatus(id, "running");
        return Response.json(
            { database: { ...dbView({ ...row!, status: "running" }, true), role: "owner" } },
            { status: 201 },
        );
    },

    "PATCH /db/:id/edit": withAccess("manager", true, async (row, req) =>
        editDb(row, await req.json().catch(() => null)),
    ),

    "DELETE /db/:id/delete": withAccess("owner", true, (row) => deleteDb(row)),

    "POST /db/:id/restart": lifecycle("restart"),
    "POST /db/:id/pause": lifecycle("pause"),
    "POST /db/:id/start": lifecycle("start"),

    "POST /db/:id/query": withAccess(
        "member",
        true,
        async (row, req) => queryDb(row, await req.json().catch(() => null)),
        { listedOrigins: true },
    ),
};