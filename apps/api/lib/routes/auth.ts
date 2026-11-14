import { env } from "../env";
import {
    getCookie,
    redirect,
    type Handler,
    type RequestContext,
} from "../http";
import {
    exchangeCodeForToken,
    fetchGithubUser,
    getAuthorizeUrl,
    fetchVerifiedEmails
} from "../auth/github";
import { logAuthEvent } from "../auth/events";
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
import { BETA_COOKIE, betaCookie, redeemBetaInvite } from "../services/beta";
import { describeAgent, logActivity } from "../services/activity";

const loginError = (reason: string, req: Request, ctx: RequestContext) => {
    void logAuthEvent("login_failed", req, ctx.ip);
    return redirect(`${env.FRONTEND_URL}/login?error=${reason}`, [
        clearStateCookie(),
    ]);
};

export const authRoutes: Record<string, Handler> = {
    "GET /auth/github": () => {
        const state = randomToken();
        return redirect(getAuthorizeUrl(state), [stateCookie(state)]);
    },

    "GET /auth/github/callback": async (req, url, ctx) => {
        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");
        const savedState = getCookie(req, STATE_COOKIE);

        if (url.searchParams.get("error")) return loginError("access_denied", req, ctx);
        if (!code || !state || state !== savedState) {
            return loginError("invalid_state", req, ctx);
        }

        try {
            const accessToken = await exchangeCodeForToken(code);
            const githubUser = await fetchGithubUser(accessToken);
            const user = await upsertUser(githubUser);
            const sessionToken = await createSession(user.id);

            await logAuthEvent("login", req, ctx.ip, user.id);

            logActivity({
                userId: user.id,
                kind: "login",
                detail: describeAgent(req.headers.get("user-agent")),
                notify: true,
            });

            const cookies = [sessionCookie(sessionToken), clearStateCookie()];
            let destination = env.FRONTEND_URL;

            const invite = getCookie(req, BETA_COOKIE);
            if (invite) {
                cookies.push(betaCookie("", 0));
                const result = await redeemBetaInvite(invite, user, await fetchVerifiedEmails(accessToken));

                if (result === "granted") destination = `${env.FRONTEND_URL}/dashboard?welcome=beta`;
                else if (result === "admin") destination = `${env.FRONTEND_URL}/dashboard`;
                else destination = `${env.FRONTEND_URL}/beta/${invite}?result=${result}`;
            }

            return redirect(destination, cookies);
        } catch (err) {
            console.error(err);
            return loginError("github_failed", req, ctx);
        }
    },

    "GET /auth/me": async (req) => {
        const user = await getSessionUser(req);
        if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
        return Response.json({ user });
    },

    "POST /auth/logout": async (req, _url, ctx) => {
        const user = await getSessionUser(req);
        await deleteSession(req);
        await logAuthEvent("logout", req, ctx.ip, user?.id ?? null);

        const headers = new Headers();
        headers.append("Set-Cookie", clearSessionCookie());
        return Response.json({ ok: true }, { headers });
    },
};