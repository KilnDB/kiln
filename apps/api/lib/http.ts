import { env } from "./env";

export type RequestContext = {
    ip: string | null;
    params: Record<string, string>;
};

export type Handler = (
    req: Request,
    url: URL,
    ctx: RequestContext,
) => Response | Promise<Response>;

const corsHeaders = {
    "Access-Control-Allow-Origin": env.FRONTEND_URL,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
};

export function preflight() {
    return new Response(null, { status: 204, headers: corsHeaders });
}

export function withCors(response: Response) {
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
    return origin !== null && origin !== env.FRONTEND_URL;
}