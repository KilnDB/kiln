import { env } from "../env";
import { getCookie, redirect, type Handler } from "../http";
import {
    exchangeCodeForToken,
    fetchGithubUser,
    getAuthorizeUrl,
} from "../auth/github";
import {
    STATE_COOKIE,
    clearSessionCookie,
    clearStateCookie,
    createSession,
    deleteSession,
    getSessionUser,
    randomToken,
    sessionCookie,
    stateCookie,
    upsertUser,
} from "../auth/session";

const loginError = (reason: string) =>
    redirect(`${env.FRONTEND_URL}/login?error=${reason}`, [clearStateCookie()]);

export const authRoutes: Record<string, Handler> = {
    "GET /auth/github": () => {
        const state = randomToken();
        return redirect(getAuthorizeUrl(state), [stateCookie(state)]);
    },

    "GET /auth/github/callback": async (req, url) => {
        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");
        const savedState = getCookie(req, STATE_COOKIE);

        if (url.searchParams.get("error")) return loginError("access_denied");
        if (!code || !state || state !== savedState) return loginError("invalid_state");

        try {
            const accessToken = await exchangeCodeForToken(code);
            const githubUser = await fetchGithubUser(accessToken);
            const user = await upsertUser(githubUser);
            const sessionToken = await createSession(user.id);

            return redirect(env.FRONTEND_URL, [
                sessionCookie(sessionToken),
                clearStateCookie(),
            ]);
        } catch (err) {
            console.error(err);
            return loginError("github_failed");
        }
    },

    "GET /auth/me": async (req) => {
        const user = await getSessionUser(req);
        if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
        return Response.json({ user });
    },

    "POST /auth/logout": async (req) => {
        await deleteSession(req);
        const headers = new Headers();
        headers.append("Set-Cookie", clearSessionCookie());
        return Response.json({ ok: true }, { headers });
    },
};