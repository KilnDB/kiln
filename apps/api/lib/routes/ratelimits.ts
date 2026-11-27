import type { Handler } from "../http";
import { authed } from "../services/access";
import { snapshot } from "../services/ratelimit";

export const rateLimitRoutes: Record<string, Handler> = {
    "GET /rate-limits": async (req, _url, ctx) => {
        const user = await authed(req, false);
        if (user instanceof Response) return user;

        return Response.json({ window_seconds: 60, limits: snapshot(req, ctx.ip) });
    },
};
