import { bucket } from "./storage";

const IMAGE_PATH = /^\/images\/([a-f0-9]{32})\/([a-z0-9_-]{1,32}\.webp)$/;
const FILE_PATH = /^\/files\/([a-f0-9]{32})\/([A-Za-z0-9][A-Za-z0-9._-]{0,99})$/;

const FILE_TYPES: Record<string, { kind: string; type: string; download?: boolean; sandbox?: boolean }> = {
    mp4: { kind: "video", type: "video/mp4" },
    webm: { kind: "video", type: "video/webm" },
    mov: { kind: "video", type: "video/quicktime" },
    mp3: { kind: "audio", type: "audio/mpeg" },
    wav: { kind: "audio", type: "audio/wav" },
    ogg: { kind: "audio", type: "audio/ogg" },
    m4a: { kind: "audio", type: "audio/mp4" },
    flac: { kind: "audio", type: "audio/flac" },
    pdf: { kind: "document", type: "application/pdf", sandbox: false },
    txt: { kind: "document", type: "text/plain; charset=utf-8" },
    csv: { kind: "document", type: "text/csv; charset=utf-8", download: true },
    json: { kind: "document", type: "application/json; charset=utf-8" },
    md: { kind: "document", type: "text/markdown; charset=utf-8" },
    woff: { kind: "font", type: "font/woff" },
    woff2: { kind: "font", type: "font/woff2" },
    ttf: { kind: "font", type: "font/ttf" },
    otf: { kind: "font", type: "font/otf" },
    zip: { kind: "archive", type: "application/zip", download: true },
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

export const notFound = () => new Response("Not found", { status: 404, headers: publicHeaders });

type Meta = { size: number; etag: string; modified: number };

const cache = new Map<string, { meta: Meta; at: number }>();
const KEEP_MS = 10 * 60_000;

const quote = (etag: string) => (etag.startsWith('"') || etag.startsWith("W/") ? etag : `"${etag}"`);

function isMissing(e: unknown) {
    const code = String((e as { code?: unknown })?.code ?? "");
    return code === "NoSuchKey" || code === "NotFound" || /NoSuchKey|not found|404/i.test(String((e as Error)?.message));
}

async function look(key: string): Promise<Meta | null> {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < KEEP_MS) return hit.meta;

    try {
        const s = await bucket.file(key).stat();
        const meta: Meta = {
            size: s.size,
            etag: quote(String(s.etag)),
            modified: s.lastModified ? new Date(s.lastModified).getTime() : 0,
        };

        if (cache.size > 5000) cache.clear();
        cache.set(key, { meta, at: Date.now() });
        return meta;
    } catch (e) {
        if (isMissing(e)) return null;
        throw e;
    }
}

function matches(req: Request, etag: string) {
    const ifNoneMatch = req.headers.get("if-none-match");
    return !!ifNoneMatch && (ifNoneMatch === "*" || ifNoneMatch.split(",").some((t) => t.trim() === etag));
}

const lastModified = (meta: Meta) => (meta.modified ? { "Last-Modified": new Date(meta.modified).toUTCString() } : {});

export async function serveImage(req: Request, pathname: string): Promise<Response> {
    const match = IMAGE_PATH.exec(pathname);
    if (!match) return notFound();

    const [, id, name] = match;
    const key = `image/${id}/${name}`;
    const meta = await look(key);
    if (!meta) return notFound();

    const headers: Record<string, string> = {
        ...publicHeaders,
        "Content-Type": "image/webp",
        ETag: meta.etag,
        ...lastModified(meta),
        "Cache-Control": "public, max-age=31536000, immutable",
    };

    if (matches(req, meta.etag)) return new Response(null, { status: 304, headers });

    headers["Content-Length"] = String(meta.size);
    if (req.method === "HEAD") return new Response(null, { headers });

    return new Response(bucket.file(key).stream(), { headers });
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

    const key = `${def.kind}/${id}/${name}`;
    const meta = await look(key);
    if (!meta) return notFound();

    const headers: Record<string, string> = {
        ...publicHeaders,
        "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges",
        "Content-Type": def.type,
        "Content-Disposition": `${def.download ? "attachment" : "inline"}; filename="${name}"`,
        "Accept-Ranges": "bytes",
        ETag: meta.etag,
        ...lastModified(meta),
        "Cache-Control": "public, max-age=31536000, immutable",
    };
    if (def.sandbox !== false) headers["Content-Security-Policy"] = "sandbox";

    if (matches(req, meta.etag)) return new Response(null, { status: 304, headers });

    if (req.method === "HEAD") {
        headers["Content-Length"] = String(meta.size);
        return new Response(null, { headers });
    }

    const rangeHeader = req.headers.get("range");
    if (rangeHeader) {
        const range = parseRange(rangeHeader, meta.size);
        if (range === "invalid") {
            return new Response(null, {
                status: 416,
                headers: { ...headers, "Content-Range": `bytes */${meta.size}` },
            });
        }
        if (range) {
            headers["Content-Range"] = `bytes ${range.start}-${range.end}/${meta.size}`;
            headers["Content-Length"] = String(range.end - range.start + 1);
            return new Response(bucket.file(key).slice(range.start, range.end + 1).stream(), {
                status: 206,
                headers,
            });
        }
    }

    headers["Content-Length"] = String(meta.size);
    return new Response(bucket.file(key).stream(), { headers });
}
