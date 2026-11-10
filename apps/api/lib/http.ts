import { env } from "./env";
import { dbAllowsOrigin } from "./services/origins";

export type RequestContext = {
    ip: string | null;
    params: Record<string, string>;
};

export type Handler = (
    req: Request,
    url: URL,
    ctx: RequestContext,
) => Response | Promise<Response>;

const primary = new URL(env.FRONTEND_URL).origin;
const allowed = new Set([primary, ...env.ALLOWED_ORIGINS]);

console.log(`CORS allows: ${[...allowed].join(", ")}`);

export const isPrimaryOrigin = (origin: string) => origin === primary;
export const isGloballyAllowed = (origin: string) => allowed.has(origin);
export const usesApiKey = (req: Request) => /^bearer\s+kiln_/i.test(req.headers.get("authorization") ?? "");

const baseHeaders = {
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
};

function corsFor(origin: string | null): Record<string, string> {
    if (!origin || !allowed.has(origin)) return { Vary: "Origin" };
    return {
        ...baseHeaders,
        "Access-Control-Allow-Origin": origin,
        ...(origin === primary ? { "Access-Control-Allow-Credentials": "true" } : {}),
    };
}

const QUERY_PATH = /^\/db\/([a-z0-9][a-z0-9-]{2,31})\/query$/;

const deny = () =>
    Response.json({ error: "Origin not allowed" }, { status: 403, headers: { Vary: "Origin" } });

export async function preflight(req: Request, url: URL) {
    const origin = req.headers.get("origin");
    if (!origin || origin === primary) return new Response(null, { status: 204, headers: corsFor(origin) });

    const query = QUERY_PATH.exec(url.pathname);
    if (query) {
        if (await dbAllowsOrigin(query[1]!, origin, allowed.has(origin))) {
            return new Response(null, {
                status: 204,
                headers: { ...baseHeaders, "Access-Control-Allow-Origin": origin },
            });
        }
        return deny();
    }

    if (allowed.has(origin)) return new Response(null, { status: 204, headers: corsFor(origin) });
    return deny();
}

export function withCors(req: Request, response: Response) {
    const headers = new Headers(response.headers);
    for (const [key, value] of Object.entries(corsFor(req.headers.get("origin")))) {
        headers.set(key, value);
    }
    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
    });
}

export function redirect(location: string, cookies: string[] = []) {
    const headers = new Headers({ Location: location });
    for (const cookie of cookies) headers.append("Set-Cookie", cookie);
    return new Response(null, { status: 302, headers });
}

export function getCookie(req: Request, name: string): string | null {
    const header = req.headers.get("cookie");
    if (!header) return null;
    for (const part of header.split(";")) {
        const [key, ...rest] = part.trim().split("=");
        if (key === name) return decodeURIComponent(rest.join("="));
    }
    return null;
}

export function serializeCookie(
    name: string,
    value: string,
    opts: { maxAge: number; secure: boolean },
) {
    const parts = [
        `${name}=${encodeURIComponent(value)}`,
        "Path=/",
        "HttpOnly",
        "SameSite=Lax",
        `Max-Age=${opts.maxAge}`,
    ];
    if (opts.secure) parts.push("Secure");
    return parts.join("; ");
}

export function hasBadOrigin(req: Request): boolean {
    const origin = req.headers.get("origin");
    if (origin === null) return false;
    if (origin === primary) return false;
    return !(allowed.has(origin) && usesApiKey(req));
}