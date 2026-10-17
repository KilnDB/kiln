import { goto } from "$app/navigation";
import { API, clearUser, auth } from "./auth.svelte";

export type DbType = "postgres" | "redis" | "mongo" | "sqlite";

export type Db = {
    id: string;
    name: string;
    type: DbType;
    status: string;
    port: number;
    created_at: string;
    username?: string;
    password?: string;
    connection?: string;
    user_id?: string;
    owner?: string;
    role?: Role;
};

export type AdminUser = {
    id: string;
    username: string;
    name: string | null;
    avatar_url: string | null;
    role: string | null;
    created_at: string;
    database_count: number;
    image_count: number;
};

export type Role = "owner" | "manager" | "member";

export type Member = {
    user_id: string;
    username: string;
    avatar_url: string | null;
    role: "member" | "manager";
    created_at: string;
};

export type Invite = { id: string; created_by: string; created_at: string; expires_at: string };

export type Variant = { url: string; width: number; height: number; bytes: number };

export type CdnImage = {
    id: string;
    variants: Record<string, Variant>;
    created_at: string;
    name?: string | null;
    mime?: string | null;
    kind?: string | null;
};

export type ApiKeyInfo = { prefix: string; created_at: string; last_used_at: string | null };

export class ApiError extends Error {
    constructor(
        message: string,
        public status: number,
        public detail?: string,
    ) {
        super(message);
    }
}

type Options = Omit<RequestInit, "body"> & { json?: unknown; body?: BodyInit | null };

export async function api<T = any>(path: string, opts: Options = {}): Promise<T> {
    const { json, ...init } = opts;
    const headers = new Headers(init.headers);
    let body = init.body;
    if (json !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(json);
    }

    const res = await fetch(`${API}${path}`, { ...init, headers, body, credentials: "include" });

    if (res.status === 401) {
        clearUser();
        await goto("/");
        throw new ApiError("Unauthorized", 401);
    }
    if (res.status === 204) return undefined as T;

    const data = await res.json().catch(() => null);

    if (res.status === 403 && data?.banned && auth.user) auth.user.role = "banned";

    if (!res.ok) {
        throw new ApiError(data?.error ?? `Request failed (${res.status})`, res.status, data?.detail);
    }
    return data as T;
}

export function errMsg(e: unknown): string {
    if (e instanceof ApiError) return e.detail ? `${e.message}: ${e.detail}` : e.message;
    return "Something went wrong";
}

export function fmtDate(value: string | null | undefined): string {
    if (!value) return "never";
    return new Date(value).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
}

export function fmtBytes(n: number): string {
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export async function copyText(text: string): Promise<boolean> {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        return false;
    }
}