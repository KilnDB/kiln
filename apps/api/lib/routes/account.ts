import { sql } from "../db";
import { clearSessionCookie, getSessionUser } from "../auth/session";
import { hasBadOrigin, type Handler } from "../http";
import { logActivity } from "../services/activity";
import { err } from "../services/dbops";

export const accountRoutes: Record<string, Handler> = {
    "GET /account": async (req) => {
        const user = await getSessionUser(req);
        if (!user) return err("Unauthorized", 401);

        const [row] = await sql`
            SELECT created_at,
                   (SELECT count(*)::int FROM sessions WHERE user_id = ${user.id} AND expires_at > now()) AS sessions
            FROM users WHERE id = ${user.id}
        `;

        return Response.json({
            account: {
                username: user.username,
                name: user.name,
                email: user.email,
                avatar_url: user.avatar_url,
                role: user.role,
                github_id: user.github_id,
                created_at: row.created_at,
                sessions: row.sessions,
            },
        });
    },

    "POST /account/sign-out-everywhere": async (req) => {
        if (hasBadOrigin(req)) return err("Forbidden", 403);
        const user = await getSessionUser(req);
        if (!user) return err("Unauthorized", 401);

        await sql`DELETE FROM sessions WHERE user_id = ${user.id}`;
        try {
            await sql`DELETE FROM github_tokens WHERE user_id = ${user.id}`;
        } catch {}

        logActivity({ userId: user.id, kind: "signout_all" });

        return new Response(null, { status: 204, headers: { "Set-Cookie": clearSessionCookie() } });
    },
};
