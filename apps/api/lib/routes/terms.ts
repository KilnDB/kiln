import { sql } from "../db";
import { hasBadOrigin, type Handler } from "../http";
import { bannedResponse } from "../auth/roles";
import { getSessionUser } from "../auth/session";
import { TOS_VERSION, markAccepted } from "../auth/terms";
import { err } from "../services/dbops";

export const termsRoutes: Record<string, Handler> = {
    "POST /auth/accept-terms": async (req) => {
        if (hasBadOrigin(req)) return err("Forbidden", 403);

        const user = await getSessionUser(req);
        if (!user) return err("Unauthorized", 401);
        if (user.role === "banned") return bannedResponse();

        await sql`
            UPDATE users SET tos_accepted_at = now(), tos_version = ${TOS_VERSION}, updated_at = now()
            WHERE id = ${user.id}
        `;
        markAccepted(user.id);

        return Response.json({ tos_accepted: true });
    },
};
