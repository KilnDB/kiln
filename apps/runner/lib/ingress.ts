import type { ServerWebSocket } from "bun";
import { docker } from "./docker";
import { env } from "./env";
import { countIn, countOut, countRequest } from "./metrics";

const routes = new Map<string, number>();
const ids = new Map<string, string>();

export const usedPorts = () => new Set(routes.values());

export async function refreshRoutes() {
    const out = await docker(
        "ps", "-a",
        "--filter", "label=kiln.app=1",
        "--format", '{{.Label "kiln.slug"}}\t{{.Label "kiln.hostport"}}\t{{.Label "kiln.id"}}',
    ).catch(() => "");

    routes.clear();
    ids.clear();
    for (const line of out.split("\n")) {
        const [slug, port, id] = line.split("\t");
        if (slug && port) {
            routes.set(slug, Number(port));
            if (id) ids.set(slug, id);
        }
    }
}

const HOP = ["connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailer", "transfer-encoding", "upgrade"];

const page = (status: number, title: string, text: string) =>
    new Response(
        `<!doctype html><meta charset="utf-8"><title>${title}</title>` +
            `<body style="font:16px system-ui;background:#1a1a1a;color:#fff;display:grid;place-items:center;height:100vh;margin:0">` +
            `<div style="text-align:center"><h1 style="font-weight:400">${title}</h1><p style="color:#aaa">${text}</p></div>`,
        {
            status,
            headers: { "Content-Type": "text/html; charset=utf-8", "X-Content-Type-Options": "nosniff" },
        },
    );

type WsData = { id?: string; target: string; protocols: string[]; upstream?: WebSocket; queue: (string | Buffer)[] };

const size = (m: string | ArrayBuffer | Buffer) => (typeof m === "string" ? Buffer.byteLength(m) : m.byteLength);

const toSend = (m: string | Buffer) => (typeof m === "string" ? m : new Uint8Array(m));

const counter = (id: string, add: (id: string, bytes: number) => void) =>
    new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, controller) {
            add(id, chunk.byteLength);
            controller.enqueue(chunk);
        },
    });

const headerBytes = (h: Headers) => {
    let n = 0;
    h.forEach((v, k) => (n += k.length + v.length + 4));
    return n;
};

const custom = new Map<string, { slug: string | null; until: number }>();

async function slugFor(host: string): Promise<string> {
    const suffix = `.${env.APPS_DOMAIN}`;
    if (host.endsWith(suffix)) return host.slice(0, -suffix.length);
    if (!host) return "";

    const hit = custom.get(host);
    if (hit && hit.until > Date.now()) return hit.slug ?? "";

    try {
        const res = await fetch(`${env.API_URL}/internal/domains/resolve?host=${encodeURIComponent(host)}`, {
            headers: { Authorization: `Bearer ${env.RUNNER_API_KEY}` },
            signal: AbortSignal.timeout(3000),
        });

        if (custom.size > 5000) custom.clear();

        if (res.ok) {
            const { slug } = (await res.json()) as { slug: string };
            custom.set(host, { slug, until: Date.now() + 60_000 });
            return slug;
        }
        if (res.status === 404) {
            custom.set(host, { slug: null, until: Date.now() + 30_000 });
            return "";
        }
    } catch {}
    return "";
}

export function startIngress() {
    Bun.serve({
        port: env.INGRESS_PORT,
        idleTimeout: 255,

        async fetch(req, server) {
            const started = performance.now();
            const host = (req.headers.get("host") ?? "").split(":")[0]!.toLowerCase();
            const slug = await slugFor(host);
            const port = routes.get(slug);
            if (!port) return page(404, "No app here", "Nothing is hosted at this address.");

            const id = ids.get(slug);
            const url = new URL(req.url);

            if (req.headers.get("upgrade")?.toLowerCase() === "websocket") {
                const protocols = (req.headers.get("sec-websocket-protocol") ?? "")
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean);
                const data: WsData = {
                    id,
                    target: `ws://127.0.0.1:${port}${url.pathname}${url.search}`,
                    protocols,
                    queue: [],
                };
                if (server.upgrade(req, { data })) {
                    if (id) countRequest(id, 101, performance.now() - started);
                    return undefined as unknown as Response;
                }
                return new Response("Upgrade failed", { status: 400 });
            }

            const headers = new Headers(req.headers);
            for (const h of HOP) headers.delete(h);
            headers.set("x-forwarded-host", host);
            headers.set("x-forwarded-proto", env.APPS_PUBLIC_BASE.startsWith("https") ? "https" : "http");
            headers.set("accept-encoding", "identity");

            if (id) countIn(id, headerBytes(req.headers));
            const body = id && req.body ? req.body.pipeThrough(counter(id, countIn)) : req.body;

            let upstream: Response;
            try {
                upstream = await fetch(`http://127.0.0.1:${port}${url.pathname}${url.search}`, {
                    method: req.method,
                    headers,
                    body,
                    redirect: "manual",
                });
            } catch {
                if (id) countRequest(id, 502, performance.now() - started);
                return page(502, "This app isn't responding", "It may be stopped, still starting, or crashed.");
            }

            if (id) countRequest(id, upstream.status, performance.now() - started);
            if (!id || !upstream.body) return upstream;

            return new Response(upstream.body.pipeThrough(counter(id, countOut)), {
                status: upstream.status,
                statusText: upstream.statusText,
                headers: upstream.headers,
            });
        },

        websocket: {
            open(ws: ServerWebSocket<WsData>) {
                const up = new WebSocket(ws.data.target, ws.data.protocols);
                up.binaryType = "arraybuffer";
                ws.data.upstream = up;
                up.onopen = () => {
                    for (const m of ws.data.queue) up.send(toSend(m));
                    ws.data.queue = [];
                };
                up.onmessage = (e) => {
                    if (ws.data.id) countOut(ws.data.id, size(e.data as string | ArrayBuffer));
                    ws.send(e.data as string | ArrayBuffer);
                };
                up.onclose = () => ws.close();
                up.onerror = () => ws.close();
            },
            message(ws: ServerWebSocket<WsData>, message: string | Buffer) {
                if (ws.data.id) countIn(ws.data.id, size(message));
                const up = ws.data.upstream;
                if (up?.readyState === WebSocket.OPEN) up.send(toSend(message));
                else ws.data.queue.push(message);
            },
            close(ws: ServerWebSocket<WsData>) {
                ws.data.upstream?.close();
            },
        },
    });

    console.log(`ingress :${env.INGRESS_PORT} (*.${env.APPS_DOMAIN})`);
}