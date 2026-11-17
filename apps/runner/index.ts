import { createHash, timingSafeEqual } from "node:crypto";
import {
    BusyError,
    buildLog,
    deleteApp,
    getApp,
    restartApp,
    runLog,
    startApp,
    startDeploy,
    stopApp,
} from "./lib/deploy";
import { ensureNetwork } from "./lib/docker";
import { env } from "./lib/env";
import { refreshRoutes, startIngress } from "./lib/ingress";
import { startMetrics } from "./lib/metrics";

const APP_PATH = /^\/apps\/([a-f0-9]{16})(?:\/(deploy|start|stop|restart|logs))?$/;
const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/;
const REPO_RE = /^https:\/\/github\.com\/[A-Za-z0-9_.-]{1,39}\/[A-Za-z0-9_.-]{1,100}$/;
const REF_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,99}$/;
const KEY_RE = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;

function isAuthorized(req: Request) {
    const header = req.headers.get("authorization") ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    const digest = (value: string) => createHash("sha256").update(value).digest();
    return timingSafeEqual(digest(token), digest(env.RUNNER_API_KEY));
}

const json = (data: unknown, status = 200) => Response.json(data, { status });
const fail = (error: string, status: number) => json({ error }, status);

function parseDeploy(body: any) {
    const slug = body?.slug;
    const repo = body?.repo;
    const ref = repo?.ref ?? null;
    const token = repo?.token;
    if (typeof slug !== "string" || !SLUG_RE.test(slug)) return "Invalid slug";
    if (typeof repo?.url !== "string" || !REPO_RE.test(repo.url) || /^\.+$/.test(repo.url.split("/").pop()!)) {
        return "Only GitHub repos are supported";
    }
    if (ref !== null && (typeof ref !== "string" || !REF_RE.test(ref))) return "Invalid branch or tag";
    if (token !== undefined && (typeof token !== "string" || !/^[\x21-\x7e]{20,4096}$/.test(token))) {
        return "Invalid token";
    }

    const vars = body?.env ?? {};
    if (typeof vars !== "object" || Array.isArray(vars) || Object.keys(vars).length > 100) return "Invalid env";
    for (const [k, v] of Object.entries(vars)) {
        if (!KEY_RE.test(k) || typeof v !== "string" || v.length > 4096) return `Invalid env var ${k}`;
    }

    const memoryMb = Number(body?.limits?.memoryMb);
    const cpus = Number(body?.limits?.cpus);
    if (!(memoryMb >= 64) || !(cpus >= 0.1)) return "Invalid limits";

    return {
        slug,
        repo: { url: repo.url as string, ref: ref as string | null, ...(token ? { token: token as string } : {}) },
        env: vars as Record<string, string>,
        limits: { memoryMb, cpus },
        queue: body?.queue === true,
    };
}

await ensureNetwork();
await refreshRoutes();
startIngress();
startMetrics();

Bun.serve({
    port: env.PORT,
    idleTimeout: 120,

    async fetch(req) {
        const url = new URL(req.url);
        if (url.pathname === "/health") return json({ ok: true });
        if (!isAuthorized(req)) return fail("Unauthorized", 401);

        const m = APP_PATH.exec(url.pathname);
        if (!m) return fail("Not found", 404);
        const id = m[1]!;
        const action = m[2];

        try {
            if (req.method === "GET" && !action) {
                const app = await getApp(id);
                return app ? json(app) : fail("Not found", 404);
            }

            if (req.method === "GET" && action === "logs") {
                const log =
                    url.searchParams.get("type") === "run" ? await runLog(id) : await buildLog(id);
                return json({ log });
            }

            if (req.method === "DELETE" && !action) {
                await deleteApp(id);
                return new Response(null, { status: 204 });
            }

            if (req.method === "POST" && action === "deploy") {
                const parsed = parseDeploy(await req.json().catch(() => null));
                if (typeof parsed === "string") return fail(parsed, 400);
                const result = await startDeploy(id, parsed);
                return json({ ok: true, queued: result === "queued" }, 202);
            }

            if (req.method === "POST" && (action === "start" || action === "stop" || action === "restart")) {
                if (!(await getApp(id))) return fail("Not found", 404);
                await { start: startApp, stop: stopApp, restart: restartApp }[action](id);
                return json({ ok: true });
            }

            return fail("Not found", 404);
        } catch (e) {
            if (e instanceof BusyError) return fail(e.message, 409);
            console.error(e);
            return fail(e instanceof Error ? e.message : "Internal server error", 409);
        }
    },
});

console.log(`runner :${env.PORT}`);