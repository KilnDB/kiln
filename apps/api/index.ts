import { migrate } from "./lib/db";
import { preflight, withCors, type Handler } from "./lib/http";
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
    async fetch(req) {
        if (req.method === "OPTIONS") return preflight();

        const url = new URL(req.url);
        const handler = routes[`${req.method} ${url.pathname}`];

        try {
            const response = handler
                ? await handler(req, url)
                : Response.json({ error: "Not found" }, { status: 404 });
            return withCors(response);
        } catch (err) {
            console.error(err);
            return withCors(
                Response.json({ error: "Internal server error" }, { status: 500 }),
            );
        }
    },
});

console.log("running");