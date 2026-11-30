import { sql } from "../db";
import { listIdentities, unlinkIdentity } from "../auth/identity";
import { isProvider } from "../auth/providers";
import { clearSessionCookie, getSessionUser } from "../auth/session";
import { hasBadOrigin, type Handler } from "../http";
import { logActivity } from "../services/activity";
import { err } from "../services/dbops";

export const accountRoutes: Record<string, Handler> = {
    "GET /account": async (req) => {
        const user = await getSessionUser(req);
        if (!user) return err("Unauthorized", 401);

        const [row] = await sql`
            SELECT created_at, primary_provider,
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
                primary_provider: row.primary_provider,
                identities: await listIdentities(user.id),
            },
        });
    },

    "DELETE /account/identities/:provider": async (req, _url, ctx) => {
        if (hasBadOrigin(req)) return err("Forbidden", 403);
        const user = await getSessionUser(req);
        if (!user) return err("Unauthorized", 401);

        const provider = ctx.params.provider ?? "";
        if (!isProvider(provider)) return err("Not found", 404);

        const result = await unlinkIdentity(user.id, provider);
        if (result === "missing") return err("That login isn't connected", 404);
        if (result === "last") return err("It's your only way to log in, connect another one first", 400);

        logActivity({ userId: user.id, kind: "identity.unlinked", detail: { provider } });
        return new Response(null, { status: 204 });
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
