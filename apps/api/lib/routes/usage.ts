import type { Handler } from "../http";
import { authed } from "../services/access";
import { getUsage, resolveLimits } from "../services/limits";

export const usageRoutes: Record<string, Handler> = {
    "GET /usage": async (req) => {
        const user = await authed(req, false);
        if (user instanceof Response) return user;

        const [{ plan, limits }, usage] = await Promise.all([resolveLimits(user.id), getUsage(user.id)]);
        return Response.json({ plan, limits, usage });
    },
};
