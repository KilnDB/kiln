function withCors(response: Response) {
    const headers = new Headers(response.headers);

    headers.set("Access-Control-Allow-Origin", "*");
    headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "*");
    headers.set("Allow-Origin", "*");

    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
    });
}

Bun.serve({
    port: 4000,
    idleTimeout: 120,
    async fetch(req) {
        if (req.method === "OPTIONS") {
            return new Response(null, {
                headers: {
                    "Access-Control-Allow-Origin": "*",
                    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
                    "Access-Control-Allow-Headers": "*",
                },
            });
        }

        const url = new URL(req.url);

        if (url.pathname === "/health") {
            return Response.json({
                ok: true,
            });
        }

        return Response.json(
            {
                error: "Not found",
            },
            {
                status: 404,
            },
        );
    },
});