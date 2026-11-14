import { sql } from "../db";
import { bannedResponse } from "../auth/roles";
import { getSessionUser, type User } from "../auth/session";
import { hasAcceptedTerms, tosResponse } from "../auth/terms";
import { hasBadOrigin, type Handler } from "../http";
import { RETENTION_DAYS, viewEntry } from "../services/activity";
import { err } from "../services/dbops";

async function owner(req: Request, mutating: boolean): Promise<User | Response> {
    if (mutating && hasBadOrigin(req)) return err("Forbidden", 403);
    const user = await getSessionUser(req);
    if (!user) return err("Unauthorized", 401);
    if (user.role === "banned") return bannedResponse();
    if (!(await hasAcceptedTerms(user.id))) return tosResponse();
    return user;
}

const DAY = 86_400_000;
const RANGE_DAYS: Record<string, number> = { "24h": 1, "7d": 7, "30d": 30, "90d": 90, "1y": 365 };
const CATEGORY: Record<string, string | null> = {
    all: null,
    logins: "login",
    databases: "db.%",
    apps: "app.%",
    uploads: "upload.%",
};

const COLUMNS = "id, kind, target_type, target_id, target_name, actor, detail, created_at, read_at";

export const activityRoutes: Record<string, Handler> = {
    "GET /activity": async (req, url) => {
        const user = await owner(req, false);
        if (user instanceof Response) return user;

        const now = new Date();
        const to = url.searchParams.get("to") ? new Date(url.searchParams.get("to")!) : now;
        let from: Date;
        if (url.searchParams.get("from")) from = new Date(url.searchParams.get("from")!);
        else from = new Date(to.getTime() - (RANGE_DAYS[url.searchParams.get("range") ?? "7d"] ?? 7) * DAY);

        if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return err("Invalid date", 400);
        if (from >= to) return err("'from' has to be before 'to'", 400);

        const oldest = new Date(now.getTime() - RETENTION_DAYS * DAY);
        if (from < oldest) from = oldest; /* nothing older is kept */

        const category = url.searchParams.get("category") ?? "all";
        if (!(category in CATEGORY)) return err("Unknown category", 400);
        const pattern = CATEGORY[category] ?? null;

        const limit = Math.min(200, Math.max(1, Number.parseInt(url.searchParams.get("limit") ?? "50", 10) || 50));
        const beforeRaw = url.searchParams.get("before");
        const before = beforeRaw && /^\d{1,18}$/.test(beforeRaw) ? beforeRaw : null;

        const rows = await sql`
            SELECT id, kind, target_type, target_id, target_name, actor, detail, created_at
            FROM activity_log
            WHERE user_id = ${user.id}
              AND created_at >= ${from.toISOString()}::timestamptz
              AND created_at < ${to.toISOString()}::timestamptz
              AND (${pattern}::text IS NULL OR kind LIKE ${pattern})
              AND (${before}::bigint IS NULL OR id < ${before})
            ORDER BY id DESC
            LIMIT ${limit + 1}
        `;

        const more = rows.length > limit;
        const page = more ? rows.slice(0, limit) : rows;

        return Response.json({
            entries: page.map(viewEntry),
            next: more ? String(page[page.length - 1].id) : null,
            from: from.toISOString(),
            to: to.toISOString(),
        });
    },

    "GET /notifications": async (req) => {
        const user = await owner(req, false);
        if (user instanceof Response) return user;

        const rows = await sql`
            SELECT id, kind, target_type, target_id, target_name, actor, detail, created_at, read_at
            FROM activity_log
            WHERE user_id = ${user.id} AND notify
            ORDER BY id DESC
            LIMIT 20
        `;
        const [{ unread }] = await sql`
            SELECT count(*)::int AS unread FROM activity_log WHERE user_id = ${user.id} AND notify AND read_at IS NULL
        `;
        return Response.json({ unread, notifications: rows.map(viewEntry) });
    },

    "GET /notifications/count": async (req) => {
        const user = await owner(req, false);
        if (user instanceof Response) return user;

        const [{ unread }] = await sql`
            SELECT count(*)::int AS unread FROM activity_log WHERE user_id = ${user.id} AND notify AND read_at IS NULL
        `;
        return Response.json({ unread });
    },

    "POST /notifications/read-all": async (req) => {
        const user = await owner(req, true);
        if (user instanceof Response) return user;

        await sql`
            UPDATE activity_log SET read_at = now()
            WHERE user_id = ${user.id} AND notify AND read_at IS NULL
        `;
        return Response.json({ unread: 0 });
    },

    "POST /notifications/:id/read": async (req, _url, ctx) => {
        const user = await owner(req, true);
        if (user instanceof Response) return user;

        const id = ctx.params.id ?? "";
        if (!/^\d{1,18}$/.test(id)) return err("Not found", 404);

        await sql`
            UPDATE activity_log SET read_at = now()
            WHERE id = ${id} AND user_id = ${user.id} AND notify AND read_at IS NULL
        `;
        return new Response(null, { status: 204 });
    },
};
