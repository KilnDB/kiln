import { MAX_KEYS, createApiKey, deleteApiKey, listApiKeys } from "../auth/apikeys";
import { bannedResponse } from "../auth/roles";
import { SCOPES, SCOPE_IDS, isScope, type Scope } from "../auth/scopes";
import { getSessionUser, type User } from "../auth/session";
import { hasAcceptedTerms, tosResponse } from "../auth/terms";
import { hasBadOrigin, type Handler } from "../http";
import { logActivity } from "../services/activity";
import { err } from "../services/dbops";

const KEY_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 _.-]{0,39}$/;
const KEY_ID_RE = /^[a-f0-9]{12}$/;

async function sessionUser(req: Request, mutating: boolean): Promise<User | Response> {
    if (mutating && hasBadOrigin(req)) return err("Forbidden", 403);
    const user = await getSessionUser(req);
    if (!user) return err("Unauthorized", 401);
    if (user.role === "banned") return bannedResponse();
    if (!(await hasAcceptedTerms(user.id))) return tosResponse();
    return user;
}

export const apiKeyRoutes: Record<string, Handler> = {
    "GET /auth/api-keys": async (req) => {
        const user = await sessionUser(req, false);
        if (user instanceof Response) return user;

        return Response.json({ keys: await listApiKeys(user.id), scopes: SCOPES, max: MAX_KEYS });
    },

    "POST /auth/api-keys": async (req) => {
        const user = await sessionUser(req, true);
        if (user instanceof Response) return user;

        const body = (await req.json().catch(() => null)) as { name?: unknown; scopes?: unknown } | null;

        const name = typeof body?.name === "string" ? body.name.trim() : "";
        if (!KEY_NAME_RE.test(name)) {
            return err("Give the key a name: letters, numbers, spaces and dashes, up to 40 characters", 400);
        }

        const requested = Array.isArray(body?.scopes) ? body.scopes : [];
        if (requested.length === 0 || !requested.every(isScope)) {
            return err(`Pick at least one scope: ${SCOPE_IDS.join(", ")}`, 400);
        }
        const scopes = [...new Set(requested as Scope[])];

        if ((await listApiKeys(user.id)).length >= MAX_KEYS) {
            return err(`You can have up to ${MAX_KEYS} API keys`, 400);
        }

        const { key, info } = await createApiKey(user.id, name, scopes);
        logActivity({ userId: user.id, kind: "apikey.created", detail: { key: name, scopes } });

        return Response.json({ key: { ...info, secret: key } }, { status: 201 });
    },

    "DELETE /auth/api-keys/:id": async (req, _url, ctx) => {
        const user = await sessionUser(req, true);
        if (user instanceof Response) return user;

        const id = ctx.params.id ?? "";
        if (!KEY_ID_RE.test(id)) return err("Not found", 404);

        const gone = await deleteApiKey(user.id, id);
        if (!gone) return err("Not found", 404);

        logActivity({ userId: user.id, kind: "apikey.revoked", detail: { key: gone.name } });
        return new Response(null, { status: 204 });
    },
};
