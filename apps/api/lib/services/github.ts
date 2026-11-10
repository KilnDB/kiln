import { createHmac, timingSafeEqual } from "node:crypto";
import { sql } from "../db";
import { env } from "../env";
import { decrypt, encrypt } from "./secrets";

/* the message is shown to the person as is */
export class GithubAccessError extends Error {}

export const githubEnabled = () => !!env.GITHUB_WEBHOOK_SECRET;

export const apiOrigin = () => new URL(env.GITHUB_REDIRECT_URI).origin;

/* has to sit under the callback URL registered on the OAuth app */
export const repoCallbackUrl = () => `${env.GITHUB_REDIRECT_URI.replace(/\/$/, "")}/repos`;

export const webhookUrl = () => env.GITHUB_WEBHOOK_URL || `${apiOrigin()}/hooks/github`;

const headers = (token: string) => ({
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "kiln",
});

async function gh<T>(path: string, token: string, init: RequestInit = {}) {
    const res = await fetch(`https://api.github.com${path}`, {
        ...init,
        headers: { ...headers(token), ...(init.body ? { "Content-Type": "application/json" } : {}) },
        signal: AbortSignal.timeout(15_000),
    });
    return { status: res.status, data: (await res.json().catch(() => null)) as T | null };
}

export async function exchangeRepoCode(code: string): Promise<{ token: string; scopes: string[] }> {
    const res = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({
            client_id: env.GITHUB_CLIENT_ID,
            client_secret: env.GITHUB_CLIENT_SECRET,
            code,
            redirect_uri: repoCallbackUrl(),
        }),
        signal: AbortSignal.timeout(15_000),
    });
    const data = (await res.json().catch(() => null)) as {
        access_token?: string;
        scope?: string;
        error?: string;
    } | null;
    if (!data?.access_token) throw new Error(`GitHub token exchange failed: ${data?.error ?? res.status}`);
    return { token: data.access_token, scopes: (data.scope ?? "").split(",").filter(Boolean) };
}

export async function githubUserId(token: string): Promise<number> {
    const { status, data } = await gh<{ id: number }>("/user", token);
    if (status !== 200 || !data) throw new Error(`GitHub responded ${status}`);
    return data.id;
}

export async function saveLink(userId: string, token: string, scopes: string[]) {
    await sql`
        INSERT INTO github_links (user_id, token, scopes)
        VALUES (${userId}, ${encrypt(token)}, ${scopes.join(",")})
        ON CONFLICT (user_id) DO UPDATE SET
            token = EXCLUDED.token, scopes = EXCLUDED.scopes, created_at = now()
    `;
}

export async function getToken(userId: string): Promise<string | null> {
    const [row] = await sql`SELECT token FROM github_links WHERE user_id = ${userId}`;
    return row ? decrypt(row.token) : null;
}

export async function deleteLink(userId: string) {
    const token = await getToken(userId);
    await sql`DELETE FROM github_links WHERE user_id = ${userId}`;
    if (!token) return;

    const basic = Buffer.from(`${env.GITHUB_CLIENT_ID}:${env.GITHUB_CLIENT_SECRET}`).toString("base64");
    await fetch(`https://api.github.com/applications/${env.GITHUB_CLIENT_ID}/token`, {
        method: "DELETE",
        headers: {
            Authorization: `Basic ${basic}`,
            Accept: "application/vnd.github+json",
            "Content-Type": "application/json",
            "User-Agent": "kiln",
        },
        body: JSON.stringify({ access_token: token }),
        signal: AbortSignal.timeout(15_000),
    }).catch(() => {});
}

export type RepoInfo = {
    id: number;
    full_name: string;
    html_url: string;
    private: boolean;
    default_branch: string;
    pushed_at: string | null;
    permissions?: { admin?: boolean };
};

export async function listRepos(token: string): Promise<RepoInfo[]> {
    const out: RepoInfo[] = [];
    for (let page = 1; page <= 5; page++) {
        const { status, data } = await gh<RepoInfo[]>(
            `/user/repos?per_page=100&sort=pushed&affiliation=owner,collaborator,organization_member&page=${page}`,
            token,
        );
        if (status === 401) throw new GithubAccessError("Your GitHub connection was revoked, reconnect GitHub");
        if (status !== 200 || !Array.isArray(data)) throw new Error(`GitHub responded ${status}`);
        out.push(...data);
        if (data.length < 100) break;
    }
    return out;
}

export async function getRepo(token: string, repoId: string | number): Promise<RepoInfo> {
    const { status, data } = await gh<RepoInfo>(`/repositories/${repoId}`, token);
    if (status === 200 && data) return data;
    if (status === 401) {
        throw new GithubAccessError("Your GitHub connection was revoked. Reconnect GitHub and try again.");
    }
    if (status === 403 || status === 404) {
        throw new GithubAccessError(
            "You can't access that repository through Kiln. If it belongs to an organization, an owner may need to approve Kiln.",
        );
    }
    throw new Error(`GitHub responded ${status}`);
}

export async function ensureHook(token: string, fullName: string): Promise<number | null> {
    const url = webhookUrl();
    const created = await gh<{ id?: number }>(`/repos/${fullName}/hooks`, token, {
        method: "POST",
        body: JSON.stringify({
            name: "web",
            active: true,
            events: ["push"],
            config: { url, content_type: "json", secret: env.GITHUB_WEBHOOK_SECRET, insecure_ssl: "0" },
        }),
    });
    if (created.status === 201 && created.data?.id) return created.data.id;

    if (created.status === 422) {
        const list = await gh<{ id: number; config?: { url?: string } }[]>(
            `/repos/${fullName}/hooks?per_page=100`,
            token,
        );
        const hit = Array.isArray(list.data) ? list.data.find((h) => h.config?.url === url) : undefined;
        if (hit) return hit.id;
    }
    return null;
}

export async function removeHook(token: string, fullName: string, hookId: string) {
    await gh(`/repos/${fullName}/hooks/${hookId}`, token, { method: "DELETE" }).catch(() => {});
}

export function verifySignature(raw: string, header: string | null): boolean {
    if (!header?.startsWith("sha256=")) return false;
    const expected = createHmac("sha256", env.GITHUB_WEBHOOK_SECRET).update(raw).digest();
    const got = Buffer.from(header.slice(7), "hex");
    return got.length === expected.length && timingSafeEqual(got, expected);
}