import { env } from "../env";
import type { Handler } from "../http";
import { authed } from "../services/access";
import { err } from "../services/dbops";
import { MigrationError, inspect, parseSource } from "../services/railway";
import { cancelMigration, getMigration, previewName, startMigration, view } from "../services/migrations";

const ID_RE = /^[a-f0-9]{12}$/;

function failure(e: unknown): Response {
    if (e instanceof MigrationError) {
        return Response.json({ error: e.message, detail: e.stage }, { status: e.stage === "run" ? 409 : 400 });
    }
    throw e;
}

const mb = (n: number) => `${(n / 1024 ** 3).toFixed(1)} GB`;

export const migrationRoutes: Record<string, Handler> = {
    "POST /migrations/inspect": async (req) => {
        const user = await authed(req, true);
        if (user instanceof Response) return user;

        const body = (await req.json().catch(() => null)) as { url?: unknown } | null;
        try {
            const found = await inspect(parseSource(body?.url));
            return Response.json({
                source: { provider: "railway", ...found, next_name: await previewName(user.id) },
            });
        } catch (e) {
            return failure(e);
        }
    },

    "POST /migrations": async (req) => {
        const user = await authed(req, true);
        if (user instanceof Response) return user;

        const body = (await req.json().catch(() => null)) as { url?: unknown } | null;
        try {
            const source = parseSource(body?.url);
            const found = await inspect(source);

            if (found.size_bytes > env.MAX_MIGRATION_BYTES) {
                throw new MigrationError(
                    `That database is ${mb(found.size_bytes)}, and the most Kiln moves in one go is ${mb(env.MAX_MIGRATION_BYTES)}`,
                );
            }

            const job = await startMigration(user.id, source, found);
            return Response.json({ migration: view(job) }, { status: 202 });
        } catch (e) {
            return failure(e);
        }
    },

    "GET /migrations/:id": async (req, _url, ctx) => {
        const user = await authed(req, false);
        if (user instanceof Response) return user;

        const id = ctx.params.id ?? "";
        if (!ID_RE.test(id)) return err("Not found", 404);

        const migration = await getMigration(user.id, id);
        return migration ? Response.json({ migration }) : err("Not found", 404);
    },

    "DELETE /migrations/:id": async (req, _url, ctx) => {
        const user = await authed(req, true);
        if (user instanceof Response) return user;

        const id = ctx.params.id ?? "";
        if (!ID_RE.test(id)) return err("Not found", 404);

        return cancelMigration(user.id, id) ? new Response(null, { status: 202 }) : err("Nothing to cancel", 404);
    },
};
