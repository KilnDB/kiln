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
    callbackUrl,
    exchangeCode,
    githubEnabled,
    saveUserToken,
    userInstallations,
    userLogin,
    userRepos,
    userToken,
    verifySignature,
    type InstallationInfo,
} from "../services/github-app";

const STATE_COOKIE = "gh_state";
const stateCookie = (value: string, maxAge = 600) =>
    serializeCookie(STATE_COOKIE, value, { maxAge, secure: env.isProd });

const back = (status: string) =>
    redirect(`${env.FRONTEND_URL}/dashboard/apps/new?github=${status}`, [stateCookie("", 0)]);

const ID_RE = /^\d{1,18}$/;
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
                console.error(`Auto-deploy failed for app ${app.id}:`, e);
            }),
        ),
    );
}

async function linkExistingApps(userId: string, token: string, installs: InstallationInfo[]) {
    const waiting = (await sql`
        SELECT DISTINCT github_repo_id::text AS id FROM apps
        WHERE user_id = ${userId} AND github_repo_id IS NOT NULL AND github_installation_id IS NULL
    `) as { id: string }[];
    if (waiting.length === 0) return;

    const want = new Set(waiting.map((w) => w.id));
    for (const inst of installs) {
        const repos = await userRepos(token, String(inst.id)).catch(() => []);
        for (const repo of repos) {
            if (!want.has(String(repo.id))) continue;
            await sql`
                UPDATE apps SET github_installation_id = ${inst.id}
                WHERE user_id = ${userId} AND github_repo_id = ${repo.id} AND github_installation_id IS NULL
            `;
        }
    }
}

export const githubRoutes: Record<string, Handler> = {
    "GET /github": async (req) => {
        const user = await authed(req, false);
        if (user instanceof Response) return user;
        if (!githubEnabled()) return Response.json({ enabled: false });

        const installations = await sql`
            SELECT id::text AS id, account_login AS account, account_type AS type
            FROM github_installations WHERE user_id = ${user.id} ORDER BY account_login
        `;
        return Response.json({
            enabled: true,
            installUrl: `${apiOrigin()}/github/install`,
            connectUrl: `${apiOrigin()}/github/connect`,
            appUrl: `https://github.com/apps/${env.GITHUB_APP_SLUG}`,
            connected: !!(await userToken(user.id)),
            installations,
        });
    },

    "GET /github/install": async (req) => {
        if (!githubEnabled()) return back("disabled");
        const user = await getSessionUser(req);
        if (!user) return back("login");
        return redirect(`https://github.com/apps/${env.GITHUB_APP_SLUG}/installations/new`);
    },

    "GET /github/connect": async (req) => {
        if (!githubEnabled()) return back("disabled");
        const user = await getSessionUser(req);
        if (!user) return back("login");

        const state = randomToken();
        const params = new URLSearchParams({
            client_id: env.GITHUB_APP_CLIENT_ID,
            redirect_uri: callbackUrl(),
            state,
        });
        return redirect(`https://github.com/login/oauth/authorize?${params}`, [stateCookie(state)]);
    },

    "GET /github/callback": async (req, url) => {
        if (!githubEnabled()) return back("disabled");

        const user = await getSessionUser(req);
        if (!user || user.role === "banned") return back("login");
        if (url.searchParams.get("error")) return back("denied");
        if (url.searchParams.get("setup_action") === "request") return back("requested");

        const state = url.searchParams.get("state");
        if (state !== null && state !== getCookie(req, STATE_COOKIE)) return back("invalid");

        const code = url.searchParams.get("code");
        if (!code) return back("invalid");

        try {
            const { token, expiresIn } = await exchangeCode(code);

            const me = await userLogin(token);
            if (String(me.id) !== String(user.github_id)) return back("mismatch");

            const installs = await userInstallations(token);
            await sql`DELETE FROM github_installations WHERE user_id = ${user.id}`;
            for (const i of installs) {
                if (!i.account) continue;
                await sql`
                    INSERT INTO github_installations (id, user_id, account_login, account_type)
                    VALUES (${i.id}, ${user.id}, ${i.account.login}, ${i.account.type})
                    ON CONFLICT (id, user_id) DO UPDATE SET
                        account_login = EXCLUDED.account_login,
                        account_type = EXCLUDED.account_type
                `;
            }

            await saveUserToken(user.id, token, expiresIn);
            await linkExistingApps(user.id, token, installs).catch((e) =>
                console.error("Linking existing apps failed:", e),
            );
            return back("connected");
        } catch (e) {
            console.error("GitHub callback failed:", e);
            return back("error");
        }
    },

    "GET /github/repos": async (req, url) => {
        if (!githubEnabled()) return err("GitHub isn't set up on this server", 503);
        const user = await authed(req, false);
        if (user instanceof Response) return user;

        const installationId = url.searchParams.get("installation") ?? "";
        if (!ID_RE.test(installationId)) return err("Invalid installation", 400);
        const [link] = await sql`
            SELECT 1 FROM github_installations WHERE id = ${installationId} AND user_id = ${user.id}
        `;
        if (!link) return err("Not found", 404);

        const token = await userToken(user.id);
        if (!token) return err("Reconnect GitHub", 409);

        try {
            const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
            const repos = (await userRepos(token, installationId))
                .filter((r) => !q || r.full_name.toLowerCase().includes(q))
                .sort((a, b) => (b.pushed_at ?? "").localeCompare(a.pushed_at ?? ""))
                .slice(0, 200)
                .map((r) => ({
                    id: r.id,
                    full_name: r.full_name,
                    html_url: r.html_url,
                    private: r.private,
                    default_branch: r.default_branch,
                    pushed_at: r.pushed_at,
                }));
            return Response.json({ repos });
        } catch (e) {
            if (e instanceof GithubAccessError) return err("Reconnect GitHub", 409);
            console.error("Listing repos failed:", e);
            return err("GitHub didn't respond", 502);
        }
    },

    "DELETE /github/installations/:id": async (req, _url, ctx) => {
        const user = await authed(req, true);
        if (user instanceof Response) return user;

        const id = ctx.params.id ?? "";
        if (!ID_RE.test(id)) return err("Not found", 404);
        await sql`DELETE FROM github_installations WHERE id = ${id} AND user_id = ${user.id}`;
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

        const event = req.headers.get("x-github-event");
        try {
            if (event === "push") await handlePush(payload);
            else if (event === "installation" && payload.action === "deleted" && payload.installation?.id) {
                await sql`DELETE FROM github_installations WHERE id = ${payload.installation.id}`;
            }
        } catch (e) {
            console.error("GitHub webhook failed:", e);
        }

        /* always answer quickly, GitHub gives up after 10 seconds */
        return Response.json({ ok: true });
    },
};