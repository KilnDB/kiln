import { sql } from "../db";
import type { Handler, RequestContext } from "../http";
import { NAME_RE, err } from "../services/dbops";
import { authed } from "../services/access";
import { logActivity } from "../services/activity";
import { deployApp, type AppRow } from "../services/appdeploy";
import { removeDomainsOf } from "../services/domains";
import {
  GithubAccessError,
  githubEnabled,
  userRepos,
  userToken,
} from "../services/github-app";
import { checkCount } from "../services/limits";
import {
  RunnerError,
  runner,
  runnerEnabled,
  type RunnerApp,
} from "../services/runner";
import { encrypt, secretsEnabled } from "../services/secrets";
import { randomToken } from "../auth/session";
import { codebergEnabled } from "../auth/codeberg";
import {
  CodebergAccessError,
  codebergToken,
  getCodebergRepo,
} from "../services/codeberg-repos";

const MAX_ENV_VARS = 50;

const APP_ID_RE = /^[a-f0-9]{16}$/;
const NUM_RE = /^\d{1,18}$/;
const REPO_RE =
  /^https:\/\/(github\.com|codeberg\.org)\/([A-Za-z0-9_.-]{1,39})\/([A-Za-z0-9_.-]{1,100}?)(?:\.git)?\/?$/;
const REF_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,99}$/;
const KEY_RE = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;

const RESERVED = new Set([
  "api",
  "www",
  "cdn",
  "admin",
  "dashboard",
  "docs",
  "app",
  "apps",
  "mail",
  "status",
  "kiln",
  "ftp",
  "ns1",
  "ns2",
  "root",
  "static",
  "assets",
  "blog",
  "help",
  "support",
]);

const appsEnabled = () => runnerEnabled() && secretsEnabled();
const disabled = () => err("App hosting isn't set up on this server", 503);

const newAppId = () =>
  Buffer.from(crypto.getRandomValues(new Uint8Array(8))).toString("hex");
const shortHex = () =>
  Buffer.from(crypto.getRandomValues(new Uint8Array(2))).toString("hex");

function parseRepo(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const m = REPO_RE.exec(value.trim());
  if (!m || /^\.+$/.test(m[2]!) || /^\.+$/.test(m[3]!)) return null;
  return `https://${m[1]}/${m[2]}/${m[3]}`;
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
    const slug =
      i === 0 ? base : `${base.slice(0, 25).replace(/-+$/, "")}-${shortHex()}`;
    if (RESERVED.has(slug)) continue;
    const [taken] = await sql`SELECT 1 FROM apps WHERE slug = ${slug}`;
    if (!taken) return slug;
  }
  throw new Error("Couldn't find a free address");
}

function runnerErr(e: unknown) {
  if (e instanceof GithubAccessError) {
    return err(
      `${e.message}. On the Apps page, press Connect GitHub and make sure this repo is selected.`,
      409,
    );
  }
  if (e instanceof CodebergAccessError) {
    return err(
      `${e.message}. On Create App, choose the Codeberg tab and press Connect Codeberg to reconnect.`,
      409,
    );
  }
  if (e instanceof RunnerError) {
    console.error(`Runner answered ${e.status}: ${e.message}`);
    return err(e.message, e.status === 409 ? 409 : 502);
  }

  console.error("Deploy failed:", e);
  const message = e instanceof Error ? e.message : String(e);
  if (/github|pem|decoder|private key|secretOrPrivateKey/i.test(message)) {
    return err(
      "Couldn't get access to the repo from GitHub, the server's GitHub App settings need checking",
      502,
    );
  }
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
  provider: app.provider,
  codeberg: !!app.codeberg_repo_id,
  needs_github: !!app.github_repo_id && !app.github_installation_id,
  private: app.repo_private,
  auto_deploy: app.auto_deploy,
  status: st?.status ?? "unknown",
  url: st?.url ?? null,
  ...(extra
    ? {
        error: st?.error ?? null,
        config: st?.config ?? null,
        exitCode: st?.exitCode ?? null,
        commit: st?.commit ?? null,
      }
    : {}),
});

type Source = {
  repoUrl: string;
  ref: string | null;
  github?: { installationId: string; repoId: string; private: boolean };
  codeberg?: { repoId: string; private: boolean };
};

async function resolveSource(
  userId: string,
  body: any,
): Promise<Source | Response> {
  const rawRef = body?.ref ?? body?.github?.ref ?? body?.codeberg?.ref;
  const ref =
    rawRef === undefined || rawRef === null || rawRef === "" ? null : rawRef;
  if (ref !== null && (typeof ref !== "string" || !REF_RE.test(ref))) {
    return err("Invalid branch or tag name", 400);
  }

  if (body?.codeberg) {
    if (!codebergEnabled())
      return err("Codeberg isn't set up on this server", 503);
    const repoId = String(body.codeberg.repoId ?? "");
    if (!NUM_RE.test(repoId)) return err("Invalid repository", 400);

    try {
      const token = await codebergToken(userId);
      if (!token)
        return err("Your Codeberg connection expired, reconnect it", 409);

      const repo = await getCodebergRepo(token, repoId);
      if (!repo)
        return err("You don't have access to that repository on Codeberg", 403);

      const repoUrl = parseRepo(repo.html_url);
      if (!repoUrl)
        return err("Kiln can only use repos hosted on codeberg.org", 400);

      return {
        repoUrl,
        ref: ref ?? repo.default_branch,
        codeberg: { repoId, private: repo.private },
      };
    } catch (e) {
      if (e instanceof CodebergAccessError)
        return err("Your Codeberg connection expired, reconnect it", 409);
      console.error("Codeberg repo check failed:", e);
      return err("Codeberg didn't respond", 502);
    }
  }

  if (!body?.github) {
    const repo = parseRepo(body?.repo);
    if (!repo)
      return err(
        "Use a public repo URL like https://github.com/owner/repo or https://codeberg.org/owner/repo",
        400,
      );
    return { repoUrl: repo, ref };
  }

  if (!githubEnabled()) return err("GitHub isn't set up on this server", 503);
  const installationId = String(body.github.installationId ?? "");
  const repoId = String(body.github.repoId ?? "");
  if (!NUM_RE.test(installationId) || !NUM_RE.test(repoId))
    return err("Invalid repository", 400);

  const [link] = await sql`
        SELECT 1 FROM github_installations WHERE id = ${installationId} AND user_id = ${userId}
    `;
  if (!link) return err("Connect GitHub first", 400);

  const token = await userToken(userId);
  if (!token) return err("Your GitHub connection expired, reconnect it", 409);

  try {
    const repo = (await userRepos(token, installationId)).find(
      (r) => String(r.id) === repoId,
    );
    if (!repo)
      return err(
        "You don't have access to that repository through the Kiln GitHub App",
        403,
      );

    return {
      repoUrl: repo.html_url,
      ref: ref ?? repo.default_branch,
      github: { installationId, repoId, private: repo.private },
    };
  } catch (e) {
    if (e instanceof GithubAccessError)
      return err("Your GitHub connection expired, reconnect it", 409);
    console.error("GitHub repo check failed:", e);
    return err("GitHub didn't respond", 502);
  }
}

const withApp =
  (
    mutating: boolean,
    run: (
      app: AppRow,
      req: Request,
      ctx: RequestContext,
    ) => Promise<Response> | Response,
  ): Handler =>
  async (req, _url, ctx) => {
    if (!appsEnabled()) return disabled();
    const user = await authed(req, mutating);
    if (user instanceof Response) return user;

    const id = ctx.params.id ?? "";
    if (!APP_ID_RE.test(id)) return err("Not found", 404);
    const [app] =
      await sql`SELECT * FROM apps WHERE id = ${id} AND user_id = ${user.id}`;
    if (!app) return err("Not found", 404);

    return run(app as AppRow, req, ctx);
  };

const DONE = {
  start: "started",
  stop: "stopped",
  restart: "restarted",
} as const;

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
    const statuses = await Promise.all(
      rows.map((a) => runner.get(a.id).catch(() => null)),
    );
    return Response.json({
      apps: rows.map((a, i) => view(a, statuses[i] ?? null)),
    });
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

    const [dup] =
      await sql`SELECT 1 FROM apps WHERE user_id = ${user.id} AND name = ${name}`;
    if (dup) return err("You already have an app with that name", 409);

    const id = newAppId();
    const slug = await makeSlug(name);
    const gh = source.github;
    const cb = source.codeberg;
    const onCodeberg = source.repoUrl.startsWith("https://codeberg.org/");
    const [app] = (await sql`
            INSERT INTO apps (id, user_id, name, slug, repo_url, repo_ref,
                              github_installation_id, github_repo_id, repo_private, auto_deploy,
                              provider, codeberg_repo_id, webhook_secret)
            VALUES (${id}, ${user.id}, ${name}, ${slug}, ${source.repoUrl}, ${source.ref},
                    ${gh?.installationId ?? null}, ${gh?.repoId ?? null}, ${gh?.private ?? cb?.private ?? false},
                    ${!!gh || onCodeberg}, ${onCodeberg ? "codeberg" : "github"}, ${cb?.repoId ?? null},
                    ${onCodeberg ? encrypt(randomToken()) : null})
            RETURNING *
        `) as AppRow[];

    try {
      await deployApp(app!, { trigger: "create" });
    } catch (e) {
      await sql`DELETE FROM apps WHERE id = ${id}`;
      return runnerErr(e);
    }

    logActivity({
      userId: user.id,
      kind: "app.created",
      target: { type: "app", id, name },
      detail: { repo: app!.repo_url },
    });

    return Response.json({ app: view(app!, null) }, { status: 201 });
  },

  "GET /apps/:id": withApp(false, async (app) => {
    const st = await runner.get(app.id).catch(() => null);
    return Response.json({ app: view(app, st, true) });
  }),

  "PATCH /apps/:id": withApp(true, async (app, req) => {
    const body = (await req.json().catch(() => null)) as {
      auto_deploy?: unknown;
    } | null;
    if (typeof body?.auto_deploy !== "boolean")
      return err("Provide auto_deploy as true or false", 400);
    if (!app.github_repo_id)
      return err("Auto-deploy needs a repo linked through GitHub", 400);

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
    await removeDomainsOf([app.id]).catch((e) =>
      console.error("Couldn't remove the app's custom domains:", e),
    );
    await sql`DELETE FROM apps WHERE id = ${app.id}`;
    logActivity({
      userId: app.user_id,
      kind: "app.deleted",
      target: { type: "app", id: app.id, name: app.name },
    });
    return new Response(null, { status: 204 });
  }),

  "GET /apps/:id/logs": withApp(false, async (app, req) => {
    const type =
      new URL(req.url).searchParams.get("type") === "run" ? "run" : "build";
    try {
      return Response.json(await runner.logs(app.id, type));
    } catch (e) {
      return runnerErr(e);
    }
  }),

  "GET /apps/:id/env": withApp(false, async (app) => {
    const rows =
      await sql`SELECT key FROM app_env WHERE app_id = ${app.id} ORDER BY key`;
    return Response.json({ env: rows.map((r: { key: string }) => r.key) });
  }),

  "PATCH /apps/:id/env": withApp(true, async (app, req) => {
    const body = (await req.json().catch(() => null)) as {
      set?: Record<string, unknown>;
      remove?: unknown;
    } | null;

    const set = body?.set ?? {};
    const remove = Array.isArray(body?.remove)
      ? (body!.remove as unknown[])
      : [];

    if (typeof set !== "object" || Array.isArray(set))
      return err("'set' must be an object", 400);

    for (const [key, value] of Object.entries(set)) {
      if (!KEY_RE.test(key) || key === "PORT" || key.startsWith("KILN_")) {
        return err(`${key} isn't a valid variable name`, 400);
      }
      if (typeof value !== "string" || value.length > 4096) {
        return err(`${key} must be a string up to 4096 characters`, 400);
      }
    }

    const [{ count }] =
      await sql`SELECT count(*)::int AS count FROM app_env WHERE app_id = ${app.id}`;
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
      if (typeof key === "string")
        await sql`DELETE FROM app_env WHERE app_id = ${app.id} AND key = ${key}`;
    }

    logActivity({
      userId: app.user_id,
      kind: "app.env_changed",
      target: { type: "app", id: app.id, name: app.name },
      detail: {
        set: Object.keys(set),
        removed: remove.filter((k) => typeof k === "string"),
      },
    });

    const rows =
      await sql`SELECT key FROM app_env WHERE app_id = ${app.id} ORDER BY key`;
    return Response.json({ env: rows.map((r: { key: string }) => r.key) });
  }),
};
