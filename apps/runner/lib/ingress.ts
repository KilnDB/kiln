import type { ServerWebSocket } from "bun";
import { docker } from "./docker";
import { env } from "./env";

const routes = new Map<string, number>();

export const usedPorts = () => new Set(routes.values());

export async function refreshRoutes() {
    const out = await docker(
        "ps", "-a",
        "--filter", "label=kiln.app=1",
        "--format", '{{.Label "kiln.slug"}}\t{{.Label "kiln.hostport"}}',
    ).catch(() => "");

    routes.clear();
    for (const line of out.split("\n")) {
        const [slug, port] = line.split("\t");
        if (slug && port) routes.set(slug, Number(port));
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

type WsData = {
    target: string;
    protocols: string[];
    upstream?: WebSocket;
    queue: (string | Uint8Array<ArrayBuffer>)[];
};

export function startIngress() {
    Bun.serve({
        port: env.INGRESS_PORT,
        idleTimeout: 255,

        async fetch(req, server) {
            const host = (req.headers.get("host") ?? "").split(":")[0]!.toLowerCase();
            const suffix = `.${env.APPS_DOMAIN}`;
            const slug = host.endsWith(suffix) ? host.slice(0, -suffix.length) : "";
            const port = routes.get(slug);
            if (!port) return page(404, "No app here", "Nothing is hosted at this address.");

            const url = new URL(req.url);

            if (req.headers.get("upgrade")?.toLowerCase() === "websocket") {
                const protocols = (req.headers.get("sec-websocket-protocol") ?? "")
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean);
                const data: WsData = {
                    target: `ws://127.0.0.1:${port}${url.pathname}${url.search}`,
                    protocols,
                    queue: [],
                };
                if (server.upgrade(req, { data })) return undefined as unknown as Response;
                return new Response("Upgrade failed", { status: 400 });
            }

            const headers = new Headers(req.headers);
            for (const h of HOP) headers.delete(h);
            headers.set("x-forwarded-host", host);
            headers.set("x-forwarded-proto", env.APPS_PUBLIC_BASE.startsWith("https") ? "https" : "http");
            headers.set("accept-encoding", "identity");

            try {
                return await fetch(`http://127.0.0.1:${port}${url.pathname}${url.search}`, {
                    method: req.method,
                    headers,
                    body: req.body,
                    redirect: "manual",
                });
            } catch {
                return page(502, "This app isn't responding", "It may be stopped, still starting, or crashed.");
            }
        },

        websocket: {
            open(ws: ServerWebSocket<WsData>) {
                const up = new WebSocket(ws.data.target, ws.data.protocols);
                up.binaryType = "arraybuffer";
                ws.data.upstream = up;
                up.onopen = () => {
                    for (const m of ws.data.queue) up.send(m);
                    ws.data.queue = [];
                };
                up.onmessage = (e) => ws.send(e.data as string | ArrayBuffer);
                up.onclose = () => ws.close();
                up.onerror = () => ws.close();
            },
            message(ws: ServerWebSocket<WsData>, message: string | Buffer) {
                const up = ws.data.upstream;

                const payload: string | Uint8Array<ArrayBuffer> =
                    typeof message === "string"
                        ? message
                        : new Uint8Array(new ArrayBuffer(message.byteLength));

                if (typeof message !== "string") {
                    (payload as Uint8Array<ArrayBuffer>).set(message);
                }

                if (up?.readyState === WebSocket.OPEN) {
                    up.send(payload);
                } else {
                    ws.data.queue.push(payload);
                }
            },
            close(ws: ServerWebSocket<WsData>) {
                ws.data.upstream?.close();
            },
        },
    });

    console.log(`ingress :${env.INGRESS_PORT} (*.${env.APPS_DOMAIN})`);
}