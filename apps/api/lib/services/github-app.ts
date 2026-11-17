import { createHmac, createSign, timingSafeEqual } from "node:crypto";
import { sql } from "../db";
import { env } from "../env";
import { decrypt, encrypt } from "./secrets";

export class GithubAccessError extends Error {}

export const githubEnabled = () =>
    !!(
        env.GITHUB_APP_ID &&
        env.GITHUB_APP_SLUG &&
        env.GITHUB_APP_CLIENT_ID &&
        env.GITHUB_APP_CLIENT_SECRET &&
        env.GITHUB_APP_PRIVATE_KEY &&
        env.GITHUB_WEBHOOK_SECRET
    );

export const apiOrigin = () => new URL(env.GITHUB_REDIRECT_URI).origin;
export const callbackUrl = () => `${apiOrigin()}/github/callback`;

const headers = (token: string) => ({
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "kiln",
});

export function appJwt(): string {
    const b64 = (v: string | Buffer) => Buffer.from(v).toString("base64url");
    const now = Math.floor(Date.now() / 1000);
    const head = b64(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const body = b64(JSON.stringify({ iat: now - 60, exp: now + 9 * 60, iss: env.GITHUB_APP_ID }));
    const sig = createSign("RSA-SHA256").update(`${head}.${body}`).sign(env.GITHUB_APP_PRIVATE_KEY);
    return `${head}.${body}.${b64(sig)}`;
}

async function gh<T>(path: string, token: string, init: RequestInit = {}) {
    const res = await fetch(`https://api.github.com${path}`, {
        ...init,
        headers: { ...headers(token), ...(init.body ? { "Content-Type": "application/json" } : {}) },
        signal: AbortSignal.timeout(15_000),
    });
    return { status: res.status, data: (await res.json().catch(() => null)) as T | null };
}

export async function installationToken(installationId: string, repoId: string): Promise<string> {
    const { status, data } = await gh<{ token?: string }>(
        `/app/installations/${installationId}/access_tokens`,
        appJwt(),
        {
            method: "POST",
            body: JSON.stringify({ repository_ids: [Number(repoId)], permissions: { contents: "read" } }),
        },
    );
    if (status === 201 && data?.token) return data.token;
    if ([401, 403, 404, 422].includes(status)) throw new GithubAccessError("Kiln can't access that repository");
    throw new Error(`GitHub responded ${status}`);
}

export async function exchangeCode(code: string): Promise<{ token: string; expiresIn: number }> {
    const res = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({
            client_id: env.GITHUB_APP_CLIENT_ID,
            client_secret: env.GITHUB_APP_CLIENT_SECRET,
            code,
            redirect_uri: callbackUrl(),
        }),
        signal: AbortSignal.timeout(15_000),
    });
    const data = (await res.json().catch(() => null)) as {
        access_token?: string;
        expires_in?: number;
        error?: string;
    } | null;
    if (!data?.access_token) throw new Error(`GitHub token exchange failed: ${data?.error ?? res.status}`);
    return { token: data.access_token, expiresIn: data.expires_in ?? 8 * 3600 };
}

export async function userLogin(token: string): Promise<{ id: number; login: string }> {
    const { status, data } = await gh<{ id: number; login: string }>("/user", token);
    if (status !== 200 || !data) throw new Error(`GitHub responded ${status}`);
    return data;
}

export type InstallationInfo = { id: number; account: { login: string; type: string } | null };

export async function userInstallations(token: string): Promise<InstallationInfo[]> {
    const { status, data } = await gh<{ installations?: InstallationInfo[] }>(
        "/user/installations?per_page=100",
        token,
    );
    if (status !== 200 || !data?.installations) throw new Error(`GitHub responded ${status}`);
    return data.installations;
}

export type RepoInfo = {
    id: number;
    full_name: string;
    html_url: string;
    private: boolean;
    default_branch: string;
    pushed_at: string | null;
};

export async function userRepos(token: string, installationId: string): Promise<RepoInfo[]> {
    const out: RepoInfo[] = [];
    for (let page = 1; page <= 5; page++) {
        const { status, data } = await gh<{ repositories?: RepoInfo[] }>(
            `/user/installations/${installationId}/repositories?per_page=100&page=${page}`,
            token,
        );
        if (status === 401) throw new GithubAccessError("reconnect");
        if (status !== 200 || !data?.repositories) throw new Error(`GitHub responded ${status}`);
        out.push(...data.repositories);
        if (data.repositories.length < 100) break;
    }
    return out;
}

export async function saveUserToken(userId: string, token: string, expiresInSeconds: number) {
    await sql`
        INSERT INTO github_tokens (user_id, token, expires_at)
        VALUES (${userId}, ${encrypt(token)}, now() + ${expiresInSeconds} * interval '1 second')
        ON CONFLICT (user_id) DO UPDATE SET token = EXCLUDED.token, expires_at = EXCLUDED.expires_at
    `;
}

export async function userToken(userId: string): Promise<string | null> {
    const [row] = await sql`SELECT token FROM github_tokens WHERE user_id = ${userId} AND expires_at > now()`;
    return row ? decrypt(row.token) : null;
}

export function verifySignature(raw: string, header: string | null): boolean {
    if (!header?.startsWith("sha256=")) return false;
    const expected = createHmac("sha256", env.GITHUB_WEBHOOK_SECRET).update(raw).digest();
    const got = Buffer.from(header.slice(7), "hex");
    return got.length === expected.length && timingSafeEqual(got, expected);
}
