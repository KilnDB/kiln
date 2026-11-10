import { sql } from "../db";

export class LimitError extends Error {}

export type Eff = number | null;
export type Limits = { databases: Eff; apps: Eff; cdn_bytes: Eff };
export type Override = number | null | "inherit";
export type Usage = { databases: number; apps: number; cdn_bytes: number };

export const PLANS = ["default", "beta", "admin"] as const;

export const CEILING = { databases: 1000, apps: 100, cdn_bytes: 10 * 1024 ** 4 };

export const numOrNull = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

export function fmtBytes(n: number): string {
    if (n < 1024) return `${n} B`;
    if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
    if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
    return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

const toOverride = (v: unknown): Override =>
    v === null || v === undefined ? "inherit" : Number(v) < 0 ? null : Number(v);

export const overrideColumn = (o: Override): number | null => (o === "inherit" ? null : o === null ? -1 : o);

export async function resolveLimits(userId: string) {
    const [row] = await sql`
        SELECT u.role, u.max_databases, u.max_apps, u.max_cdn_bytes,
               r.max_databases AS r_databases, r.max_apps AS r_apps, r.max_cdn_bytes AS r_cdn
        FROM users u
        LEFT JOIN role_limits r ON r.role = CASE WHEN u.role IN ('beta', 'admin') THEN u.role ELSE 'default' END
        WHERE u.id = ${userId}
    `;

    const plan = row?.role === "beta" || row?.role === "admin" ? (row.role as string) : "default";
    const planLimits: Limits = {
        databases: numOrNull(row?.r_databases),
        apps: numOrNull(row?.r_apps),
        cdn_bytes: numOrNull(row?.r_cdn),
    };
    const overrides = {
        databases: toOverride(row?.max_databases),
        apps: toOverride(row?.max_apps),
        cdn_bytes: toOverride(row?.max_cdn_bytes),
    };
    const pick = (o: Override, p: Eff): Eff => (o === "inherit" ? p : o);

    const limits: Limits = {
        databases: pick(overrides.databases, planLimits.databases),
        apps: pick(overrides.apps, planLimits.apps),
        cdn_bytes: pick(overrides.cdn_bytes, planLimits.cdn_bytes),
    };

    return { plan, planLimits, overrides, limits };
}

export async function getUsage(userId: string): Promise<Usage> {
    const [row] = await sql`
        SELECT (SELECT count(*) FROM databases WHERE user_id = ${userId})::int AS databases,
               (SELECT count(*) FROM apps WHERE user_id = ${userId})::int AS apps,
               (SELECT COALESCE(SUM(bytes), 0) FROM images WHERE user_id = ${userId})::bigint AS cdn_bytes
    `;
    return {
        databases: Number(row.databases),
        apps: Number(row.apps),
        cdn_bytes: Number(row.cdn_bytes),
    };
}

export async function checkCount(userId: string, what: "databases" | "apps"): Promise<Response | null> {
    const { limits } = await resolveLimits(userId);
    const limit = limits[what];
    if (limit === null) return null;

    const used = (await getUsage(userId))[what];
    if (used < limit) return null;

    const noun = limit === 1 ? what.slice(0, -1) : what;
    return Response.json(
        { error: `You've reached your limit of ${limit} ${noun}`, limit: what },
        { status: 403 },
    );
}

export async function cdnRoom(userId: string): Promise<{ limit: number | null; used: number }> {
    const { limits } = await resolveLimits(userId);
    return { limit: limits.cdn_bytes, used: (await getUsage(userId)).cdn_bytes };
}

export const cdnFull = (limit: number, used: number) =>
    Response.json(
        { error: `Your CDN storage is full (${fmtBytes(used)} of ${fmtBytes(limit)} used)`, limit: "cdn" },
        { status: 413 },
    );

export function parseLimit(value: unknown, max: number, field: string): number | null {
    if (value === null) return null;
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > max) {
        throw new LimitError(`${field} must be a whole number from 0 to ${max}, or null for unlimited`);
    }
    return value;
}

export function parseOverride(value: unknown, max: number, field: string): Override {
    return value === "inherit" ? "inherit" : parseLimit(value, max, field);
}
