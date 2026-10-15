import { sql } from "../db";
import { hasBadOrigin, type Handler } from "../http";
import { getAuthUser } from "../auth/apikeys";
import type { User } from "../auth/session";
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
    getOwnedDb,
    lifecycleDb,
    queryDb,
    setDbStatus,
    type DbAction,
} from "../services/dbops";

const newId = () => Buffer.from(crypto.getRandomValues(new Uint8Array(5))).toString("hex");
const newPassword = () => Buffer.from(crypto.getRandomValues(new Uint8Array(18))).toString("base64url");

async function authed(req: Request, mutating: boolean): Promise<User | Response> {
    if (mutating && hasBadOrigin(req)) return err("Forbidden", 403);
    const user = await getAuthUser(req);
    if (!user) return err("Unauthorized", 401);
    return user;
}

async function pickPort(): Promise<number> {
    const rows = await sql`SELECT port FROM databases`;
    const used = new Set<number>(rows.map((r: { port: number }) => r.port));
    for (let i = 0; i < 200; i++) {
        const port = PORT_MIN + Math.floor(Math.random() * (PORT_MAX - PORT_MIN + 1));
        if (!used.has(port)) return port;
    }
    throw new Error("No free database ports");
}

const owned =
    (
        mutating: boolean,
        run: (row: DbRow, req: Request) => Promise<Response> | Response,
    ): Handler =>
    async (req, _url, ctx) => {
        const user = await authed(req, mutating);
        if (user instanceof Response) return user;

        const row = await getOwnedDb(ctx.params.id ?? "", user.id);
        if (!row) return err("Not found", 404);
        return run(row, req);
    };

const lifecycle = (action: DbAction): Handler => owned(true, (row) => lifecycleDb(row, action));

export const databasesRoutes: Record<string, Handler> = {
    "GET /db": async (req) => {
        const user = await authed(req, false);
        if (user instanceof Response) return user;

        const rows = await sql`
            SELECT * FROM databases WHERE user_id = ${user.id} ORDER BY created_at DESC
        `;
        return Response.json({ databases: rows.map((r: DbRow) => dbView(r)) });
    },

    "GET /db/:id": owned(false, (row) => Response.json({ database: dbView(row, true) })),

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

        const id = newId();
        const port = await pickPort();
        const password = newPassword();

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
        return Response.json({ database: dbView({ ...row!, status: "running" }, true) }, { status: 201 });
    },

    "PATCH /db/:id/edit": owned(true, async (row, req) => editDb(row, await req.json().catch(() => null))),

    "DELETE /db/:id/delete": owned(true, (row) => deleteDb(row)),

    "POST /db/:id/restart": lifecycle("restart"),
    "POST /db/:id/pause": lifecycle("pause"),
    "POST /db/:id/start": lifecycle("start"),

    "POST /db/:id/query": owned(true, async (row, req) => queryDb(row, await req.json().catch(() => null))),
};