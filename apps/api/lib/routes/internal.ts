import { timingSafeEqual } from "node:crypto";
import { sql } from "../db";
import { env } from "../env";
import type { Handler } from "../http";
import { logActivity } from "../services/activity";
import { err } from "../services/dbops";
import { saveAppSamples } from "../services/metrics";

const APP_ID_RE = /^[a-f0-9]{16}$/;

function isRunner(req: Request): boolean {
    const given = Buffer.from((req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, ""));
    const wanted = Buffer.from(env.RUNNER_API_KEY ?? "");
    return wanted.length > 0 && given.length === wanted.length && timingSafeEqual(given, wanted);
}

export const internalRoutes: Record<string, Handler> = {
    "POST /internal/deploys": async (req) => {
        if (!isRunner(req)) return err("Not found", 404);

        const body = (await req.json().catch(() => null)) as {
            id?: unknown;
            status?: unknown;
            error?: unknown;
            commit?: { sha?: unknown; subject?: unknown };
        } | null;

        const id = typeof body?.id === "string" ? body.id : "";
        if (!APP_ID_RE.test(id) || (body?.status !== "running" && body?.status !== "failed")) {
            return err("Bad request", 400);
        }

        const [app] = await sql`SELECT id, user_id, name FROM apps WHERE id = ${id}`;
        if (!app) return new Response(null, { status: 204 }); /* deleted while it was building */

        logActivity({
            userId: app.user_id,
            kind: body.status === "running" ? "app.deployed" : "app.failed",
            target: { type: "app", id: app.id, name: app.name },
            detail: {
                ...(typeof body.error === "string" && body.error ? { error: body.error.slice(0, 300) } : {}),
                ...(typeof body.commit?.sha === "string"
                    ? { commit: { sha: body.commit.sha.slice(0, 40), subject: String(body.commit.subject ?? "").slice(0, 120) } }
                    : {}),
            },
            notify: true,
        });

        return new Response(null, { status: 204 });
    },
    "POST /internal/metrics": async (req) => {
        if (!isRunner(req)) return err("Not found", 404);

        const body = (await req.json().catch(() => null)) as { samples?: unknown } | null;
        if (!Array.isArray(body?.samples)) return err("Bad request", 400);

        await saveAppSamples(body.samples);
        return new Response(null, { status: 204 });
    },
};
