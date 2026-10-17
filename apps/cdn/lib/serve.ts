import { join } from "node:path";
import { env } from "./env";

const IMAGE_PATH = /^\/images\/([a-f0-9]{32})\/([a-z0-9_-]{1,32}\.webp)$/;
const FILE_PATH = /^\/files\/([a-f0-9]{32})\/([A-Za-z0-9][A-Za-z0-9._-]{0,99})$/;

const FILE_TYPES: Record<string, { type: string; download?: boolean; sandbox?: boolean }> = {
    mp4: { type: "video/mp4" },
    webm: { type: "video/webm" },
    mov: { type: "video/quicktime" },
    mp3: { type: "audio/mpeg" },
    wav: { type: "audio/wav" },
    ogg: { type: "audio/ogg" },
    m4a: { type: "audio/mp4" },
    flac: { type: "audio/flac" },
    pdf: { type: "application/pdf", sandbox: false },
    txt: { type: "text/plain; charset=utf-8" },
    csv: { type: "text/csv; charset=utf-8", download: true },
    json: { type: "application/json; charset=utf-8" },
    md: { type: "text/markdown; charset=utf-8" },
    woff: { type: "font/woff" },
    woff2: { type: "font/woff2" },
    ttf: { type: "font/ttf" },
    otf: { type: "font/otf" },

    zip: { type: "application/zip", download: true },
};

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
            "Access-Control-Allow-Headers": "Range",
        },
    });
}

export const notFound = () =>
    new Response("Not found", { status: 404, headers: publicHeaders });

function etagOf(file: Bun.BunFile) {
    return `"${file.size.toString(16)}-${Math.floor(file.lastModified).toString(16)}"`;
}

function matches(req: Request, etag: string) {
    const ifNoneMatch = req.headers.get("if-none-match");
    return !!ifNoneMatch && (ifNoneMatch === "*" || ifNoneMatch.split(",").some((t) => t.trim() === etag));
}

export async function serveImage(req: Request, pathname: string): Promise<Response> {
    const match = IMAGE_PATH.exec(pathname);
    if (!match) return notFound();

    const [, id, name] = match;
    const file = Bun.file(join(env.STORAGE_DIR, id!, name!));
    if (!(await file.exists())) return notFound();

    const etag = etagOf(file);
    const headers: Record<string, string> = {
        ...publicHeaders,
        "Content-Type": "image/webp",
        ETag: etag,
        "Cache-Control": "public, max-age=31536000, immutable",
    };

    if (matches(req, etag)) return new Response(null, { status: 304, headers });

    if (req.method === "HEAD") {
        headers["Content-Length"] = String(file.size);
        return new Response(null, { headers });
    }
    return new Response(file, { headers });
}

function parseRange(header: string, size: number): { start: number; end: number } | "invalid" | null {
    const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
    if (!m) return null;

    const [, a, b] = m;
    if (a === "" && b === "") return null;

    let start: number;
    let end: number;
    if (a === "") {
        const n = Number(b);
        if (n === 0) return "invalid";
        start = Math.max(0, size - n);
        end = size - 1;
    } else {
        start = Number(a);
        end = b === "" ? size - 1 : Math.min(Number(b), size - 1);
    }

    if (start > end || start >= size) return "invalid";
    return { start, end };
}

export async function serveFile(req: Request, pathname: string): Promise<Response> {
    const match = FILE_PATH.exec(pathname);
    if (!match) return notFound();

    const [, id, name] = match;
    const ext = name!.includes(".") ? name!.split(".").pop()!.toLowerCase() : "";
    const def = FILE_TYPES[ext];
    if (!def) return notFound();

    const file = Bun.file(join(env.STORAGE_DIR, id!, name!));
    if (!(await file.exists())) return notFound();

    const etag = etagOf(file);
    const headers: Record<string, string> = {
        ...publicHeaders,
        "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges",
        "Content-Type": def.type,
        "Content-Disposition": `${def.download ? "attachment" : "inline"}; filename="${name}"`,
        "Accept-Ranges": "bytes",
        ETag: etag,
        "Cache-Control": "public, max-age=31536000, immutable",
    };
    if (def.sandbox !== false) headers["Content-Security-Policy"] = "sandbox";

    if (matches(req, etag)) return new Response(null, { status: 304, headers });

    if (req.method === "HEAD") {
        headers["Content-Length"] = String(file.size);
        return new Response(null, { headers });
    }

    const rangeHeader = req.headers.get("range");
    if (rangeHeader) {
        const range = parseRange(rangeHeader, file.size);
        if (range === "invalid") {
            return new Response(null, {
                status: 416,
                headers: { ...headers, "Content-Range": `bytes */${file.size}` },
            });
        }
        if (range) {
            headers["Content-Range"] = `bytes ${range.start}-${range.end}/${file.size}`;
            headers["Content-Length"] = String(range.end - range.start + 1);
            return new Response(file.slice(range.start, range.end + 1), { status: 206, headers });
        }
    }

    return new Response(file, { headers });
}