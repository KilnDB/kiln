import { env } from "./lib/env";
import { notFound, preflight, serveFile, serveImage } from "./lib/serve";

Bun.serve({
    port: env.PORT,
    async fetch(req) {
        const startedAt = performance.now();
        const url = new URL(req.url);

        let res: Response;
        try {
            if (req.method === "OPTIONS") {
                res = preflight();
            } else if (url.pathname === "/health") {
                res = Response.json({ ok: true });
            } else if (req.method !== "GET" && req.method !== "HEAD") {
                res = new Response("Method not allowed", {
                    status: 405,
                    headers: { Allow: "GET, HEAD, OPTIONS" },
                });
            } else if (url.pathname.startsWith("/images/")) {
                res = await serveImage(req, url.pathname);
            } else if (url.pathname.startsWith("/files/")) {
                res = await serveFile(req, url.pathname);
            } else {
                res = notFound();
            }
        } catch (err) {
            console.error(err);
            res = new Response("Internal server error", { status: 500 });
        }

        const ms = Math.round(performance.now() - startedAt);
        console.log(`${req.method} ${url.pathname} ${res.status} ${ms}ms`);
        return res;
    },
});

console.log(`running :${env.PORT}`);