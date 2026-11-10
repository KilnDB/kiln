import { migrate } from "./lib/db";
import { preflight, withCors, type Handler } from "./lib/http";
import { getClientIp } from "./lib/ip";
import { logRequest } from "./lib/logger";
import { env } from "./lib/env";
import { createRouter } from "./lib/router";
import { BannedError, bannedResponse } from "./lib/auth/roles";
import { authRoutes } from "./lib/routes/auth";
import { imagesRoutes } from "./lib/routes/images";
import { databasesRoutes } from "./lib/routes/databases";
import { apiKeyRoutes } from "./lib/routes/apikeys";
import { adminRoutes } from "./lib/routes/admin";
import { sharingRoutes } from "./lib/routes/sharing";
import { webhookRoutes } from "./lib/routes/webhook";
import { originsRoutes } from "./lib/routes/origins";
import { appsRoutes } from "./lib/routes/apps";
import { githubRoutes } from "./lib/routes/github";
import { usageRoutes } from "./lib/routes/usage";
import { betaRoutes } from "./lib/routes/beta";

const routes: Record<string, Handler> = {
    "GET /health": () => Response.json({ ok: true }),
    ...authRoutes,
    ...imagesRoutes,
    ...databasesRoutes,
    ...apiKeyRoutes,
    ...adminRoutes,
    ...sharingRoutes,
    ...webhookRoutes,
    ...originsRoutes,
    ...appsRoutes,
    ...githubRoutes,
    ...usageRoutes,
    ...betaRoutes,
};

const match = createRouter(routes);

await migrate();

Bun.serve({
    port: 4000,
    idleTimeout: 120,
    maxRequestBodySize: env.MAX_UPLOAD_BYTES + 1024 * 1024,
    async fetch(req, server) {
        const startedAt = performance.now();
        const url = new URL(req.url);
        const ip = getClientIp(req, server);

        if (req.method === "OPTIONS") {
            const res = await preflight(req, url);
            logRequest(req, url, res.status, startedAt, ip);
            return res;
        }

        const matched = match(req.method, url.pathname);

        let response: Response;
        try {
            response = matched
                ? await matched.handler(req, url, { ip, params: matched.params })
                : Response.json({ error: "Not found" }, { status: 404 });
        } catch (err) {
            if (err instanceof BannedError) {
                response = bannedResponse();
            } else {
                console.error(err);
                response = Response.json({ error: "Internal server error" }, { status: 500 });
            }
        }

        logRequest(req, url, response.status, startedAt, ip);
        return withCors(req, response);
    },
});

console.log("running");