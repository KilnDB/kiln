import { migrate } from "./lib/db";
import { preflight, withCors, type Handler } from "./lib/http";
import { getClientIp } from "./lib/ip";
import { logRequest } from "./lib/logger";
import { authRoutes } from "./lib/routes/auth";

const routes: Record<string, Handler> = {
    "GET /health": () => Response.json({ ok: true }),
    ...authRoutes,

    /* example
     "POST /test": async (req) => {
         const body = await req.json();
         return Response.json({ received: body }, { status: 201 });
     }, */
};

await migrate();

Bun.serve({
    port: 4000,
    idleTimeout: 120,
    async fetch(req, server) {
        const startedAt = performance.now();
        const url = new URL(req.url);
        const ip = getClientIp(req, server);

        if (req.method === "OPTIONS") {
            const res = preflight();
            logRequest(req, url, res.status, startedAt, ip);
            return res;
        }

        const handler = routes[`${req.method} ${url.pathname}`];

        let response: Response;
        try {
            response = handler
                ? await handler(req, url, { ip })
                : Response.json({ error: "Not found" }, { status: 404 });
        } catch (err) {
            console.error(err);
            response = Response.json({ error: "Internal server error" }, { status: 500 });
        }

        logRequest(req, url, response.status, startedAt, ip);
        return withCors(response);
    },
});

console.log("running");