import { getCookie, type RequestContext } from "../http";
import { SESSION_COOKIE } from "../auth/session";

export type Category = "global" | "auth" | "read" | "write" | "query" | "upload" | "create";

type Policy = { limit: number; label: string; description: string };

export const WINDOW_MS = 60_000;

export const POLICIES: Record<Category, Policy> = {
    global: { limit: 600, label: "Everything", description: "All requests from your IP address" },
    read: { limit: 240, label: "Reading", description: "Listing and viewing things" },
    write: { limit: 90, label: "Changing things", description: "Creating, editing and deleting" },
    query: { limit: 120, label: "Database queries", description: "Running queries on a database" },
    upload: { limit: 30, label: "Uploads", description: "Uploading files to the CDN" },
    create: { limit: 12, label: "New databases, apps and deploys", description: "Making databases and apps, and deploying" },
    auth: { limit: 30, label: "Logging in", description: "Login and invite links, per IP address" },
};

const DISABLED = process.env.RATE_LIMIT_DISABLED === "1";

type Slot = { n: number; end: number };
const slots = new Map<string, Slot>();

function hit(key: string, limit: number, now: number) {
    let slot = slots.get(key);
    if (!slot || slot.end <= now) {
        slot = { n: 0, end: now + WINDOW_MS };
        slots.set(key, slot);
    }
    slot.n++;
    return {
        ok: slot.n <= limit,
        limit,
        remaining: Math.max(0, limit - slot.n),
        reset: Math.max(1, Math.ceil((slot.end - now) / 1000)),
    };
}

const sweep = setInterval(() => {
    const now = Date.now();
    for (const [key, slot] of slots) if (slot.end <= now) slots.delete(key);
    if (slots.size > 300_000) slots.clear();
}, 60_000);
(sweep as { unref?: () => void }).unref?.();

function identity(req: Request, ip: string): string {
    const header = req.headers.get("authorization");
    if (header) {
        const token = header.replace(/^Bearer\s+/i, "").trim();
        if (token) return `k:${Bun.hash(token).toString(36)}`;
    }
    const session = getCookie(req, SESSION_COOKIE);
    if (session) return `s:${Bun.hash(session).toString(36)}`;
    return `ip:${ip}`;
}

export function classify(method: string, path: string): Exclude<Category, "global"> | null {
    if (path === "/health" || path === "/rate-limits" || path === "/hooks/github" || path.startsWith("/hooks/") || path.startsWith("/email/") || path.startsWith("/internal/")) {
        return null;
    }

    if (path.startsWith("/auth/github") || path.startsWith("/auth/codeberg") || path.startsWith("/beta/") || path.startsWith("/invites/")) return "auth";
    if (/^\/github\/(install|connect|callback)$/.test(path)) return "auth";

    if (method === "POST" && path === "/images") return "upload";
    if (method === "POST" && /^\/(admin\/databases|db)\/[^/]+\/query$/.test(path)) return "query";
    if (method === "POST" && (path === "/migrations" || path === "/migrations/inspect")) return "create";
    if (method === "POST" && (path === "/db/create" || path === "/apps" || /^\/apps\/[^/]+\/deploy$/.test(path))) {
        return "create";
    }

    return method === "GET" || method === "HEAD" ? "read" : "write";
}

export type Verdict = { ok: boolean; headers: Record<string, string>; retryAfter: number };

export function checkRate(req: Request, ip: string, method: string, path: string): Verdict {
    const pass: Verdict = { ok: true, headers: {}, retryAfter: 0 };
    if (DISABLED) return pass;

    const category = classify(method, path);
    if (!category) return pass;

    const now = Date.now();

    let result = hit(`global|${ip}`, POLICIES.global.limit, now);
    if (result.ok) {
        const key = category === "auth" ? `auth|${ip}` : `${category}|${identity(req, ip)}`;
        result = hit(key, POLICIES[category].limit, now);
    }

    const headers: Record<string, string> = {
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": String(result.remaining),
        "X-RateLimit-Reset": String(result.reset),
    };
    if (!result.ok) headers["Retry-After"] = String(result.reset);

    return { ok: result.ok, headers, retryAfter: result.reset };
}

export function tooMany(verdict: Verdict): Response {
    return Response.json(
        {
            error: `Too many requests. Try again in ${verdict.retryAfter} second${verdict.retryAfter === 1 ? "" : "s"}.`,
            retry_after: verdict.retryAfter,
        },
        { status: 429, headers: verdict.headers },
    );
}

export function snapshot(req: Request, ip: string) {
    const now = Date.now();
    const id = identity(req, ip);

    const rows: { id: Category; key: string }[] = [
        { id: "global", key: `global|${ip}` },
        { id: "read", key: `read|${id}` },
        { id: "write", key: `write|${id}` },
        { id: "query", key: `query|${id}` },
        { id: "upload", key: `upload|${id}` },
        { id: "create", key: `create|${id}` },
        { id: "auth", key: `auth|${ip}` },
    ];

    return rows.map(({ id: cat, key }) => {
        const policy = POLICIES[cat];
        const slot = slots.get(key);
        const live = !!slot && slot.end > now;
        const used = live ? Math.min(slot!.n, policy.limit) : 0;
        return {
            id: cat,
            label: policy.label,
            description: policy.description,
            limit: policy.limit,
            used,
            remaining: policy.limit - used,
            resets_in: live ? Math.max(1, Math.ceil((slot!.end - now) / 1000)) : WINDOW_MS / 1000,
        };
    });
}

export type { RequestContext };
