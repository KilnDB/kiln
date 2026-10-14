const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "*",
};

function withCors(response: Response) {
    const headers = new Headers(response.headers);
    for (const [key, value] of Object.entries(corsHeaders)) {
        headers.set(key, value);
    }
    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
    });
}

type Handler = (req: Request, url: URL) => Response | Promise<Response>;

const routes: Record<string, Handler> = {
    "GET /health": () => Response.json({ ok: true }),

    /* example
     "POST /test": async (req) => {
         const body = await req.json();
         return Response.json({ received: body }, { status: 201 });
     }, */
};

Bun.serve({
    port: 4000,
    idleTimeout: 120,
    async fetch(req) {
        if (req.method === "OPTIONS") {
            return new Response(null, { status: 204, headers: corsHeaders });
        }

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