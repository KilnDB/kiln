import { join } from "node:path";
import { env } from "./env";

const IMAGE_PATH = /^\/images\/([a-f0-9]{32})\/([a-z0-9_-]{1,32}\.webp)$/;

const publicHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Cross-Origin-Resource-Policy": "cross-origin",
    "X-Content-Type-Options": "nosniff",
};

export function preflight() {
    return new Response(null, {
        status: 204,
        headers: {
            ...publicHeaders,
            "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
        },
    });
}

export const notFound = () =>
    new Response("Not found", { status: 404, headers: publicHeaders });

export async function serveImage(req: Request, pathname: string): Promise<Response> {
    const match = IMAGE_PATH.exec(pathname);
    if (!match) return notFound();

    const [, id, name] = match;
    const file = Bun.file(join(env.STORAGE_DIR, id!, name!));
    if (!(await file.exists())) return notFound();

    const etag = `"${file.size.toString(16)}-${Math.floor(file.lastModified).toString(16)}"`;
    const headers: Record<string, string> = {
        ...publicHeaders,
        "Content-Type": "image/webp",
        ETag: etag,
        "Cache-Control": "public, max-age=31536000, immutable",
    };

    const ifNoneMatch = req.headers.get("if-none-match");
    if (ifNoneMatch && (ifNoneMatch === "*" || ifNoneMatch.split(",").some((t) => t.trim() === etag))) {
        return new Response(null, { status: 304, headers });
    }

    if (req.method === "HEAD") {
        headers["Content-Length"] = String(file.size);
        return new Response(null, { headers });
    }
    return new Response(file, { headers });
}