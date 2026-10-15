import { sql } from "../db";
import type { Handler } from "../http";
import { requireAdmin } from "../auth/roles";
import { deleteFromProcessor } from "../services/processor";
import type { DbRow } from "../services/databases";
import {
    dbView,
    deleteDb,
    editDb,
    err,
    getDbById,
    lifecycleDb,
    queryDb,
} from "../services/dbops";

const USER_ID_RE = /^\d{1,18}$/;
const IMAGE_ID_RE = /^[a-f0-9]{32}$/;

function intParam(value: string | null, min: number, max: number, fallback: number) {
    const n = Number.parseInt(value ?? "", 10);
    if (Number.isNaN(n)) return fallback;
    return Math.min(max, Math.max(min, n));
}

const anyDb =
    (
        mutating: boolean,
        run: (row: DbRow, req: Request) => Promise<Response> | Response,
    ): Handler =>
    async (req, _url, ctx) => {
        const admin = await requireAdmin(req, mutating);
        if (admin instanceof Response) return admin;

        const row = await getDbById(ctx.params.id ?? "");
        if (!row) return err("Not found", 404);
        return run(row, req);
    };

export const adminRoutes: Record<string, Handler> = {
    "GET /admin/stats": async (req) => {
        const admin = await requireAdmin(req, false);
        if (admin instanceof Response) return admin;

        const [stats] = await sql`
            SELECT
                (SELECT count(*) FROM users)::int AS users,
                (SELECT count(*) FROM databases)::int AS databases,
                (SELECT count(*) FROM databases WHERE status = 'running')::int AS running_databases,
                (SELECT count(*) FROM images)::int AS images
        `;
        return Response.json({ stats });
    },

    "GET /admin/users": async (req, url) => {
        const admin = await requireAdmin(req, false);
        if (admin instanceof Response) return admin;

        const q = (url.searchParams.get("q") ?? "").trim().slice(0, 64);
        const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
        const limit = intParam(url.searchParams.get("limit"), 1, 100, 25);
        const offset = intParam(url.searchParams.get("offset"), 0, 1_000_000, 0);

        const rows = await sql`
            SELECT u.id, u.username, u.name, u.avatar_url, u.role, u.created_at,
                   (SELECT count(*) FROM databases d WHERE d.user_id = u.id)::int AS database_count,
                   (SELECT count(*) FROM images i WHERE i.user_id = u.id)::int AS image_count
            FROM users u
            WHERE u.username ILIKE ${like} OR u.id::text = ${q}
            ORDER BY u.created_at DESC, u.id
            LIMIT ${limit + 1} OFFSET ${offset}
        `;
        return Response.json({ users: rows.slice(0, limit), hasMore: rows.length > limit });
    },

    "GET /admin/users/:userId": async (req, _url, ctx) => {
        const admin = await requireAdmin(req, false);
        if (admin instanceof Response) return admin;

        const userId = ctx.params.userId ?? "";
        if (!USER_ID_RE.test(userId)) return err("Not found", 404);

        const [user] = await sql`
            SELECT id, github_id, username, name, email, avatar_url, role, created_at
            FROM users WHERE id = ${userId}
        `;
        if (!user) return err("Not found", 404);

        const databases = await sql`
            SELECT * FROM databases WHERE user_id = ${userId} ORDER BY created_at DESC
        `;
        const [{ count }] = await sql`
            SELECT count(*)::int AS count FROM images WHERE user_id = ${userId}
        `;

        return Response.json({
            user,
            databases: databases.map((d: DbRow) => dbView(d)),
            imageCount: count,
        });
    },

    "GET /admin/users/:userId/images": async (req, url, ctx) => {
        const admin = await requireAdmin(req, false);
        if (admin instanceof Response) return admin;

        const userId = ctx.params.userId ?? "";
        if (!USER_ID_RE.test(userId)) return err("Not found", 404);

        const limit = intParam(url.searchParams.get("limit"), 1, 100, 24);
        const offset = intParam(url.searchParams.get("offset"), 0, 1_000_000, 0);

        const rows = await sql`
            SELECT id, variants, created_at
            FROM images
            WHERE user_id = ${userId}
            ORDER BY created_at DESC, id
            LIMIT ${limit + 1} OFFSET ${offset}
        `;
        return Response.json({ images: rows.slice(0, limit), hasMore: rows.length > limit });
    },

    "GET /admin/databases": async (req, url) => {
        const admin = await requireAdmin(req, false);
        if (admin instanceof Response) return admin;

        const limit = intParam(url.searchParams.get("limit"), 1, 100, 25);
        const offset = intParam(url.searchParams.get("offset"), 0, 1_000_000, 0);

        const rows = await sql`
            SELECT d.*, u.username AS owner_username
            FROM databases d
            JOIN users u ON u.id = d.user_id
            ORDER BY d.created_at DESC, d.id
            LIMIT ${limit + 1} OFFSET ${offset}
        `;
        return Response.json({
            databases: rows.slice(0, limit).map((r: DbRow & { owner_username: string }) => ({
                ...dbView(r),
                user_id: r.user_id,
                owner: r.owner_username,
            })),
            hasMore: rows.length > limit,
        });
    },

    "GET /admin/databases/:id": anyDb(false, async (row) => {
        const [owner] = await sql`
            SELECT id, username, avatar_url FROM users WHERE id = ${row.user_id}
        `;
        return Response.json({ database: dbView(row, true), owner: owner ?? null });
    }),

    "PATCH /admin/databases/:id/edit": anyDb(true, async (row, req) =>
        editDb(row, await req.json().catch(() => null)),
    ),
    "DELETE /admin/databases/:id/delete": anyDb(true, (row) => deleteDb(row)),
    "POST /admin/databases/:id/start": anyDb(true, (row) => lifecycleDb(row, "start")),
    "POST /admin/databases/:id/pause": anyDb(true, (row) => lifecycleDb(row, "pause")),
    "POST /admin/databases/:id/restart": anyDb(true, (row) => lifecycleDb(row, "restart")),
    "POST /admin/databases/:id/query": anyDb(true, async (row, req) =>
        queryDb(row, await req.json().catch(() => null)),
    ),

    "DELETE /admin/images/:id": async (req, _url, ctx) => {
        const admin = await requireAdmin(req, true);
        if (admin instanceof Response) return admin;

        const id = ctx.params.id ?? "";
        if (!IMAGE_ID_RE.test(id)) return err("Not found", 404);

        const [image] = await sql`SELECT id FROM images WHERE id = ${id}`;
        if (!image) return err("Not found", 404);

        try {
            await deleteFromProcessor(id);
        } catch (e) {
            console.error("Image processor delete failed:", e);
            return err("Image service unavailable", 502);
        }

        await sql`DELETE FROM images WHERE id = ${id}`;
        return new Response(null, { status: 204 });
    },
};