import { sql } from "../db";
import {
    hasBadOrigin,
    isGloballyAllowed,
    isPrimaryOrigin,
    type Handler,
    type RequestContext,
} from "../http";
import { getAuthUser } from "../auth/apikeys";
import type { User } from "../auth/session";
import type { DbRow } from "./databases";
import { databaseKeyOf, getDbByKey } from "./dbkeys";
import { ID_RE, err } from "./dbops";

export type Role = "owner" | "manager" | "member";
export type AccessRow = DbRow & { access_role: Role; owner_username: string };

const RANK: Record<Role, number> = { member: 1, manager: 2, owner: 3 };

export const atLeast = (role: Role, min: Role) => RANK[role] >= RANK[min];

export async function authed(req: Request, mutating: boolean): Promise<User | Response> {
    if (mutating && hasBadOrigin(req)) return err("Forbidden", 403);
    const user = await getAuthUser(req);
    if (!user) return err("Unauthorized", 401);
    return user;
}

export async function getAccessibleDb(id: string, userId: string): Promise<AccessRow | null> {
    if (!ID_RE.test(id)) return null;
    const [row] = await sql`
        SELECT d.*, o.username AS owner_username,
               CASE WHEN d.user_id = ${userId} THEN 'owner' ELSE m.role END AS access_role
        FROM databases d
        JOIN users o ON o.id = d.user_id
        LEFT JOIN database_members m ON m.db_id = d.id AND m.user_id = ${userId}
        WHERE d.id = ${id}
          AND (d.user_id = ${userId} OR (m.user_id IS NOT NULL AND o.role IS DISTINCT FROM 'banned'))
    `;
    return row ?? null;
}

function withOrigin(res: Response, origin: string) {
    const headers = new Headers(res.headers);
    headers.set("Access-Control-Allow-Origin", origin);
    headers.append("Vary", "Origin");
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

export const withAccess =
    (
        min: Role,
        mutating: boolean,
        run: (row: AccessRow, req: Request, user: User, ctx: RequestContext) => Promise<Response> | Response,
        opts: { listedOrigins?: boolean } = {},
    ): Handler =>
    async (req, _url, ctx) => {
        const origin = req.headers.get("origin");
        const foreign = !!origin && !isPrimaryOrigin(origin);

        const dbKey = databaseKeyOf(req);
        if (dbKey) {
            if (!opts.listedOrigins) return err("Database keys can only run queries", 403);

            const row = await getDbByKey(dbKey, ctx.params.id ?? "");
            if (!row) return err("Unauthorized", 401);

            if (foreign) {
                const list = row.allowed_origins ?? [];
                const ok = list.includes(origin!) || (list.length === 0 && isGloballyAllowed(origin!));
                if (!ok) return err("This website isn't allowed to use this database", 403);
            }

            const res = await run(row, req, { id: row.user_id, username: row.owner_username } as User, ctx);
            return foreign ? withOrigin(res, origin!) : res;
        }

        if (mutating && foreign && opts.listedOrigins) {
            return err("Websites have to use a database key (kilndb_...), not an account API key", 403);
        }

        if (mutating && hasBadOrigin(req)) return err("Forbidden", 403);

        const user = await getAuthUser(req);
        if (!user) return err("Unauthorized", 401);

        const row = await getAccessibleDb(ctx.params.id ?? "", user.id);
        if (!row) return err("Not found", 404);
        if (!atLeast(row.access_role, min)) return err("You don't have permission to do that", 403);

        return run(row, req, user, ctx);
    };