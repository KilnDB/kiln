import { hasBadOrigin, type Handler } from "../http";
import { getSessionUser } from "../auth/session";
import { deleteApiKey, getApiKeyInfo, regenerateApiKey } from "../auth/apikeys";
import { bannedResponse } from "../auth/roles";
import { hasAcceptedTerms, tosResponse } from "../auth/terms";

async function sessionUser(req: Request, mutating: boolean) {
    if (mutating && hasBadOrigin(req)) {
        return Response.json({ error: "Forbidden" }, { status: 403 });
    }
    const user = await getSessionUser(req);
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (user.role === "banned") return bannedResponse();
    if (!(await hasAcceptedTerms(user.id))) return tosResponse();
    return user;
}

export const apiKeyRoutes: Record<string, Handler> = {
    "GET /auth/api-key": async (req) => {
        const user = await sessionUser(req, false);
        if (user instanceof Response) return user;
        return Response.json({ apiKey: await getApiKeyInfo(user.id) });
    },

    "POST /auth/api-key": async (req) => {
        const user = await sessionUser(req, true);
        if (user instanceof Response) return user;

        if (await getApiKeyInfo(user.id)) {
            return Response.json(
                { error: "You already have an API key, use /auth/api-key/refresh to replace it" },
                { status: 409 },
            );
        }
        return Response.json({ apiKey: await regenerateApiKey(user.id) }, { status: 201 });
    },

    "POST /auth/api-key/refresh": async (req) => {
        const user = await sessionUser(req, true);
        if (user instanceof Response) return user;
        return Response.json({ apiKey: await regenerateApiKey(user.id) });
    },

    "DELETE /auth/api-key": async (req) => {
        const user = await sessionUser(req, true);
        if (user instanceof Response) return user;
        if (!(await deleteApiKey(user.id))) {
            return Response.json({ error: "Not found" }, { status: 404 });
        }
        return new Response(null, { status: 204 });
    },
};