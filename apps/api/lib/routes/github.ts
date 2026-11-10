import { sql } from "../db";
import { env } from "../env";
import { getCookie, redirect, serializeCookie, type Handler } from "../http";
import { getSessionUser, randomToken } from "../auth/session";
import { authed } from "../services/access";
import { deployApp, type AppRow } from "../services/appdeploy";
import { err } from "../services/dbops";
import {
    GithubAccessError,
    apiOrigin,
    deleteLink,
    exchangeRepoCode,
    getToken,
    githubEnabled,
    githubUserId,
    listRepos,
    repoCallbackUrl,
    saveLink,
    verifySignature,
} from "../services/github";

const STATE_COOKIE = "gh_state";
const stateCookie = (value: string, maxAge = 600) =>
    serializeCookie(STATE_COOKIE, value, { maxAge, secure: env.isProd });

const back = (status: string) =>
    redirect(`${env.FRONTEND_URL}/dashboard/apps?github=${status}`, [stateCookie("", 0)]);

const REPO_URL_RE = /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

async function handlePush(payload: any) {
    const ref = String(payload.ref ?? "");
    if (!ref.startsWith("refs/heads/") || payload.deleted) return;
    const branch = ref.slice("refs/heads/".length);

    const repoId = payload.repository?.id;
    if (!repoId) return;

    const htmlUrl = String(payload.repository?.html_url ?? "");
    if (REPO_URL_RE.test(htmlUrl)) {
        await sql`UPDATE apps SET repo_url = ${htmlUrl} WHERE github_repo_id = ${repoId} AND repo_url <> ${htmlUrl}`;
    }

    const apps = (await sql`
        SELECT a.* FROM apps a
        JOIN users u ON u.id = a.user_id
        WHERE a.github_repo_id = ${repoId}
          AND a.repo_ref = ${branch}
          AND a.auto_deploy
          AND u.role IS DISTINCT FROM 'banned'
    `) as AppRow[];

    await Promise.allSettled(
        apps.map((app) =>
            deployApp(app, { queue: true }).catch((e) => {
                console.error(`Auto-deploy failed for app ${app.id}:`, e instanceof Error ? e.message : e);
            }),
        ),
    );
}

export const githubRoutes: Record<string, Handler> = {
    "GET /github": async (req) => {
        const user = await authed(req, false);
        if (user instanceof Response) return user;
        if (!githubEnabled()) return Response.json({ enabled: false });

        return Response.json({
            enabled: true,
            connected: !!(await getToken(user.id)),
            connectUrl: `${apiOrigin()}/github/connect`,
            manageUrl: `https://github.com/settings/connections/applications/${env.GITHUB_CLIENT_ID}`,
        });
    },

    "GET /github/connect": async (req) => {
        if (!githubEnabled()) return back("disabled");
        const user = await getSessionUser(req);
        if (!user) return back("login");

        const state = randomToken();
        const params = new URLSearchParams({
            client_id: env.GITHUB_CLIENT_ID,
            redirect_uri: repoCallbackUrl(),
            scope: "repo",
            state,
        });
        return redirect(`https://github.com/login/oauth/authorize?${params}`, [stateCookie(state)]);
    },

    "GET /auth/github/callback/repos": async (req, url) => {
        if (!githubEnabled()) return back("disabled");

        const user = await getSessionUser(req);
        if (!user || user.role === "banned") return back("login");
        if (url.searchParams.get("error")) return back("denied");

        const state = url.searchParams.get("state");
        if (!state || state !== getCookie(req, STATE_COOKIE)) return back("invalid");
        const code = url.searchParams.get("code");
        if (!code) return back("invalid");

        try {
            const { token, scopes } = await exchangeRepoCode(code);

            if (String(await githubUserId(token)) !== String(user.github_id)) return back("mismatch");
            if (!scopes.includes("repo")) return back("denied");

            await saveLink(user.id, token, scopes);
            return back("connected");
        } catch (e) {
            console.error("GitHub connect failed:", e);
            return back("error");
        }
    },

    "GET /github/repos": async (req, url) => {
        if (!githubEnabled()) return err("GitHub isn't set up on this server", 503);
        const user = await authed(req, false);
        if (user instanceof Response) return user;

        const token = await getToken(user.id);
        if (!token) return err("Connect GitHub first", 409);

        try {
            const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
            const repos = (await listRepos(token))
                .filter((r) => !q || r.full_name.toLowerCase().includes(q))
                .slice(0, 300)
                .map((r) => ({
                    id: r.id,
                    full_name: r.full_name,
                    html_url: r.html_url,
                    private: r.private,
                    default_branch: r.default_branch,
                    pushed_at: r.pushed_at,
                    admin: !!r.permissions?.admin,
                }));
            return Response.json({ repos });
        } catch (e) {
            if (e instanceof GithubAccessError) return err(e.message, 409);
            console.error("Listing repos failed:", e);
            return err("GitHub didn't respond", 502);
        }
    },

    "DELETE /github": async (req) => {
        const user = await authed(req, true);
        if (user instanceof Response) return user;

        await deleteLink(user.id);
        await sql`UPDATE apps SET auto_deploy = false WHERE user_id = ${user.id}`;
        return new Response(null, { status: 204 });
    },

    "POST /hooks/github": async (req) => {
        if (!githubEnabled()) return err("Not configured", 503);

        const raw = await req.text();
        if (!verifySignature(raw, req.headers.get("x-hub-signature-256"))) {
            return err("Bad signature", 401);
        }

        let payload: any;
        try {
            payload = JSON.parse(raw);
        } catch {
            return err("Bad payload", 400);
        }

        try {
            if (req.headers.get("x-github-event") === "push") await handlePush(payload);
        } catch (e) {
            console.error("GitHub webhook failed:", e);
        }

        /* always answer quickly, GitHub gives up after 10 seconds */
        return Response.json({ ok: true });
    },
};