import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "./lib/env";
import { ImageRejectedError, deleteImage, processImage } from "./lib/process";

function isAuthorized(req: Request) {
    const header = req.headers.get("authorization") ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    const digest = (value: string) => createHash("sha256").update(value).digest();
    return timingSafeEqual(digest(token), digest(env.PROCESSOR_API_KEY));
}

Bun.serve({
    port: env.PORT,
    idleTimeout: 120,
    maxRequestBodySize: env.MAX_UPLOAD_BYTES + 1024 * 1024,

    async fetch(req) {
        const url = new URL(req.url);
        const route = `${req.method} ${url.pathname}`;

        try {
            if (route === "GET /health") return Response.json({ ok: true });

            if (route === "POST /process") {
                if (!isAuthorized(req)) {
                    return Response.json({ error: "Unauthorized" }, { status: 401 });
                }

                let file: unknown;
                try {
                    file = (await req.formData()).get("file");
                } catch {
                    return Response.json(
                        { error: "Expected multipart/form-data with a 'file' field" },
                        { status: 400 },
                    );
                }
                if (!(file instanceof File)) {
                    return Response.json({ error: "Missing 'file' field" }, { status: 400 });
                }
                if (file.size > env.MAX_UPLOAD_BYTES) {
                    return Response.json({ error: "File too large" }, { status: 413 });
                }

                const result = await processImage(Buffer.from(await file.arrayBuffer()));
                return Response.json(result, { status: 201 });
            }

            const deleteMatch =
                req.method === "DELETE" ? /^\/images\/([a-f0-9]{32})$/.exec(url.pathname) : null;
            if (deleteMatch) {
                if (!isAuthorized(req)) {
                    return Response.json({ error: "Unauthorized" }, { status: 401 });
                }
                await deleteImage(deleteMatch[1]!);
                return new Response(null, { status: 204 });
            }

            return Response.json({ error: "Not found" }, { status: 404 });
        } catch (err) {
            if (err instanceof ImageRejectedError) {
                return Response.json({ error: err.message }, { status: err.status });
            }
            console.error(err);
            return Response.json({ error: "Internal server error" }, { status: 500 });
        }
    },
});

console.log(`running:${env.PORT}`);