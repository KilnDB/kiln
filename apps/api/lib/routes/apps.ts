import { sql } from "../db";
import type { Handler, RequestContext } from "../http";
import { NAME_RE, err } from "../services/dbops";
import { authed } from "../services/access";
import { deployApp, type AppRow } from "../services/appdeploy";
import {
    GithubAccessError,
    ensureHook,
    getRepo,
    getToken,
    githubEnabled,
    removeHook,
} from "../services/github";
import { RunnerError, runner, runnerEnabled, type RunnerApp } from "../services/runner";
import { encrypt, secretsEnabled } from "../services/secrets";
import { checkCount } from "../services/limits";
import { logActivity } from "../services/activity";
import { removeDomainsOf } from "../services/domains";

const MAX_APPS = 3;
const MAX_ENV_VARS = 50;

const APP_ID_RE = /^[a-f0-9]{16}$/;
const NUM_RE = /^\d{1,18}$/;
const REPO_RE = /^https:\/\/github\.com\/([A-Za-z0-9_.-]{1,39})\/([A-Za-z0-9_.-]{1,100}?)(?:\.git)?\/?$/;
const REF_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,99}$/;
const KEY_RE = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;

const RESERVED = new Set([
    "api", "www", "cdn", "admin", "dashboard", "docs", "app", "apps", "mail", "status",
    "kiln", "ftp", "ns1", "ns2", "root", "static", "assets", "blog", "help", "support",
]);

const appsEnabled = () => runnerEnabled() && secretsEnabled();
const disabled = () => err("App hosting isn't set up on this server", 503);

const newAppId = () => Buffer.from(crypto.getRandomValues(new Uint8Array(8))).toString("hex");
const shortHex = () => Buffer.from(crypto.getRandomValues(new Uint8Array(2))).toString("hex");
const fullNameOf = (app: AppRow) => app.repo_url.replace("https://github.com/", "");

function parseRepo(value: unknown): string | null {
    if (typeof value !== "string") return null;
    const m = REPO_RE.exec(value.trim());
    if (!m || /^\.+$/.test(m[1]!) || /^\.+$/.test(m[2]!)) return null;
    return `https://github.com/${m[1]}/${m[2]}`;
}

async function makeSlug(name: string): Promise<string> {
    const base =
        name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "")
            .slice(0, 30)
            .replace(/-+$/, "") || "app";

    for (let i = 0; i < 10; i++) {
        const slug = i === 0 ? base : `${base.slice(0, 25).replace(/-+$/, "")}-${shortHex()}`;
        if (RESERVED.has(slug)) continue;
        const [taken] = await sql`SELECT 1 FROM apps WHERE slug = ${slug}`;
        if (!taken) return slug;
    }
    throw new Error("Couldn't find a free address");
}

function runnerErr(e: unknown) {
    if (e instanceof GithubAccessError) return err(e.message, 409);
    if (e instanceof RunnerError) return err(e.message, e.status === 409 ? 409 : 502);
    console.error("Runner call failed:", e);
    return err("The app runner is unavailable", 502);
}

const view = (app: AppRow, st: RunnerApp | null, extra = false) => ({
    id: app.id,
    name: app.name,
    slug: app.slug,
    repo_url: app.repo_url,
    repo_ref: app.repo_ref,
    created_at: app.created_at,
    github: !!app.github_repo_id,
    private: app.repo_private,
    auto_deploy: app.auto_deploy,
    hook: !!app.github_hook_id,
    status: st?.status ?? "unknown",
    url: st?.url ?? null,
    ...(extra
        ? { error: st?.error ?? null, config: st?.config ?? null, exitCode: st?.exitCode ?? null, commit: st?.commit ?? null }
        : {}),
});

type Source = {
    repoUrl: string;
    ref: string | null;
    github?: { repoId: string; private: boolean };
};

async function resolveSource(userId: string, body: any): Promise<Source | Response> {
    const rawRef = body?.ref ?? body?.github?.ref;
    const ref = rawRef === undefined || rawRef === null || rawRef === "" ? null : rawRef;
    if (ref !== null && (typeof ref !== "string" || !REF_RE.test(ref))) {
        return err("Invalid branch or tag name", 400);
    }

    if (!body?.github) {
        const repo = parseRepo(body?.repo);
        if (!repo) return err("Use a public GitHub repo URL like https://github.com/owner/repo", 400);
        return { repoUrl: repo, ref };
    }

    if (!githubEnabled()) return err("GitHub isn't set up on this server", 503);
    const repoId = String(body.github.repoId ?? "");
    if (!NUM_RE.test(repoId)) return err("Invalid repository", 400);

    const token = await getToken(userId);
    if (!token) return err("Connect GitHub first", 409);

    try {
        const repo = await getRepo(token, repoId);
        return {
            repoUrl: repo.html_url,
            ref: ref ?? repo.default_branch,
            github: { repoId, private: repo.private },
        };
    } catch (e) {
        if (e instanceof GithubAccessError) return err(e.message, 403);
        console.error("GitHub repo check failed:", e);
        return err("GitHub didn't respond", 502);
    }
}

const withApp =
    (
        mutating: boolean,
        run: (app: AppRow, req: Request, ctx: RequestContext) => Promise<Response> | Response,
    ): Handler =>
    async (req, _url, ctx) => {
        if (!appsEnabled()) return disabled();
        const user = await authed(req, mutating);
        if (user instanceof Response) return user;

        const id = ctx.params.id ?? "";
        if (!APP_ID_RE.test(id)) return err("Not found", 404);
        const [app] = await sql`SELECT * FROM apps WHERE id = ${id} AND user_id = ${user.id}`;
        if (!app) return err("Not found", 404);

        return run(app as AppRow, req, ctx);
    };

const DONE = { start: "started", stop: "stopped", restart: "restarted" } as const;

const control = (action: "start" | "stop" | "restart"): Handler =>
    withApp(true, async (app) => {
        try {
            await runner[action](app.id);
        } catch (e) {
            return runnerErr(e);
        }
        logActivity({
            userId: app.user_id,
            kind: `app.${DONE[action]}`,
            target: { type: "app", id: app.id, name: app.name },
        });
        return Response.json({ ok: true });
    });

export const appsRoutes: Record<string, Handler> = {
    "GET /apps": async (req) => {
        if (!appsEnabled()) return disabled();
        const user = await authed(req, false);
        if (user instanceof Response) return user;

        const rows = (await sql`
            SELECT * FROM apps WHERE user_id = ${user.id} ORDER BY created_at DESC
        `) as AppRow[];
        const statuses = await Promise.all(rows.map((a) => runner.get(a.id).catch(() => null)));
        return Response.json({ apps: rows.map((a, i) => view(a, statuses[i] ?? null)) });
    },

    "POST /apps": async (req) => {
        if (!appsEnabled()) return disabled();
        const user = await authed(req, true);
        if (user instanceof Response) return user;

        const body = (await req.json().catch(() => null)) as any;

        const name = typeof body?.name === "string" ? body.name.trim() : "";
        if (!NAME_RE.test(name)) return err("Invalid name", 400);

        const source = await resolveSource(user.id, body);
        if (source instanceof Response) return source;

        const blocked = await checkCount(user.id, "apps");
        if (blocked) return blocked;

        const [dup] = await sql`SELECT 1 FROM apps WHERE user_id = ${user.id} AND name = ${name}`;
        if (dup) return err("You already have an app with that name", 409);

        const id = newAppId();
        const slug = await makeSlug(name);
        const gh = source.github;
        const [row] = (await sql`
            INSERT INTO apps (id, user_id, name, slug, repo_url, repo_ref, github_repo_id, repo_private, auto_deploy)
            VALUES (${id}, ${user.id}, ${name}, ${slug}, ${source.repoUrl}, ${source.ref},
                    ${gh?.repoId ?? null}, ${gh?.private ?? false}, false)
            RETURNING *
        `) as AppRow[];
        const app = row!;

        let warning: string | null = null;
        if (gh) {
            const token = await getToken(user.id);
            const hookId = token ? await ensureHook(token, fullNameOf(app)).catch(() => null) : null;
            if (hookId) {
                await sql`UPDATE apps SET github_hook_id = ${hookId}, auto_deploy = true WHERE id = ${id}`;
                app.github_hook_id = String(hookId);
                app.auto_deploy = true;
            } else {
                warning = "Auto-deploy is off: Kiln couldn't add a webhook to that repo. You need admin access to it.";
            }
        }

        try {
            await deployApp(app, { trigger: "create" });
        } catch (e) {
            await sql`DELETE FROM apps WHERE id = ${id}`;
            return runnerErr(e);
        }

        logActivity({
            userId: user.id,
            kind: "app.created",
            target: { type: "app", id, name },
            detail: { repo: app.repo_url },
        });

        return Response.json({ app: view(app, null), warning }, { status: 201 });
    },

    "GET /apps/:id": withApp(false, async (app) => {
        const st = await runner.get(app.id).catch(() => null);
        return Response.json({ app: view(app, st, true) });
    }),

    "PATCH /apps/:id": withApp(true, async (app, req) => {
        const body = (await req.json().catch(() => null)) as { auto_deploy?: unknown } | null;
        if (typeof body?.auto_deploy !== "boolean") return err("Provide auto_deploy as true or false", 400);
        if (!app.github_repo_id) return err("Auto-deploy needs a repo from your connected GitHub", 400);

        if (body.auto_deploy && !app.github_hook_id) {
            const token = await getToken(app.user_id);
            if (!token) return err("Reconnect GitHub first", 409);

            const hookId = await ensureHook(token, fullNameOf(app)).catch(() => null);
            if (!hookId) return err("Kiln couldn't add a webhook to that repo. You need admin access to it.", 409);
            await sql`UPDATE apps SET github_hook_id = ${hookId} WHERE id = ${app.id}`;
        }

        await sql`UPDATE apps SET auto_deploy = ${body.auto_deploy} WHERE id = ${app.id}`;
        logActivity({
            userId: app.user_id,
            kind: "app.autodeploy",
            target: { type: "app", id: app.id, name: app.name },
            detail: { on: body.auto_deploy },
        });
        return Response.json({ auto_deploy: body.auto_deploy });
    }),

    "POST /apps/:id/deploy": withApp(true, async (app) => {
        try {
            await deployApp(app);
        } catch (e) {
            return runnerErr(e);
        }
        return Response.json({ ok: true }, { status: 202 });
    }),

    "POST /apps/:id/start": control("start"),
    "POST /apps/:id/stop": control("stop"),
    "POST /apps/:id/restart": control("restart"),

    "DELETE /apps/:id": withApp(true, async (app) => {
        try {
            await runner.remove(app.id);
        } catch (e) {
            return runnerErr(e);
        }
        await sql`DELETE FROM apps WHERE id = ${app.id}`;

        logActivity({ userId: app.user_id, kind: "app.deleted", target: { type: "app", id: app.id, name: app.name } });

        await removeDomainsOf([app.id]).catch((e) => console.error("Couldn't remove the app's custom domains:", e));

        if (app.github_hook_id && app.github_repo_id) {
            const [other] = await sql`
                SELECT 1 FROM apps WHERE github_repo_id = ${app.github_repo_id} AND auto_deploy LIMIT 1
            `;
            const token = await getToken(app.user_id);
            if (!other && token) await removeHook(token, fullNameOf(app), app.github_hook_id);
        }

        return new Response(null, { status: 204 });
    }),

    "GET /apps/:id/logs": withApp(false, async (app, req) => {
        const type = new URL(req.url).searchParams.get("type") === "run" ? "run" : "build";
        try {
            return Response.json(await runner.logs(app.id, type));
        } catch (e) {
            return runnerErr(e);
        }
    }),

    "GET /apps/:id/env": withApp(false, async (app) => {
        const rows = await sql`SELECT key FROM app_env WHERE app_id = ${app.id} ORDER BY key`;
        return Response.json({ env: rows.map((r: { key: string }) => r.key) });
    }),

    "PATCH /apps/:id/env": withApp(true, async (app, req) => {
        const body = (await req.json().catch(() => null)) as {
            set?: Record<string, unknown>;
            remove?: unknown;
        } | null;

        const set = body?.set ?? {};
        const remove = Array.isArray(body?.remove) ? (body!.remove as unknown[]) : [];

        if (typeof set !== "object" || Array.isArray(set)) return err("'set' must be an object", 400);

        for (const [key, value] of Object.entries(set)) {
            if (!KEY_RE.test(key) || key === "PORT" || key.startsWith("KILN_")) {
                return err(`${key} isn't a valid variable name`, 400);
            }
            if (typeof value !== "string" || value.length > 4096) {
                return err(`${key} must be a string up to 4096 characters`, 400);
            }
        }

        const [{ count }] = await sql`SELECT count(*)::int AS count FROM app_env WHERE app_id = ${app.id}`;
        if (count + Object.keys(set).length > MAX_ENV_VARS) {
            return err(`An app can have up to ${MAX_ENV_VARS} variables`, 400);
        }

        for (const [key, value] of Object.entries(set)) {
            await sql`
                INSERT INTO app_env (app_id, key, value) VALUES (${app.id}, ${key}, ${encrypt(value as string)})
                ON CONFLICT (app_id, key) DO UPDATE SET value = EXCLUDED.value
            `;
        }
        for (const key of remove) {
            if (typeof key === "string") await sql`DELETE FROM app_env WHERE app_id = ${app.id} AND key = ${key}`;
        }

        const rows = await sql`SELECT key FROM app_env WHERE app_id = ${app.id} ORDER BY key`;
        logActivity({
            userId: app.user_id,
            kind: "app.env_changed",
            target: { type: "app", id: app.id, name: app.name },
            detail: { set: Object.keys(set), removed: remove.filter((k) => typeof k === "string") },
        });
        return Response.json({ env: rows.map((r: { key: string }) => r.key) });
    }),
};