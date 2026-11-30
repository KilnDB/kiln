import { sql } from "../db";
import { env } from "../env";
import { refreshCodebergToken, type CodebergTokens } from "../auth/codeberg";
import { decrypt, encrypt } from "./secrets";

export class CodebergAccessError extends Error {}

export async function saveCodebergToken(userId: string, t: CodebergTokens) {
    await sql`
        INSERT INTO codeberg_tokens (user_id, access_token, refresh_token, expires_at)
        VALUES (${userId}, ${encrypt(t.token)}, ${t.refreshToken ? encrypt(t.refreshToken) : null},
                now() + ${t.expiresIn} * interval '1 second')
        ON CONFLICT (user_id) DO UPDATE SET
            access_token = EXCLUDED.access_token,
            refresh_token = EXCLUDED.refresh_token,
            expires_at = EXCLUDED.expires_at
    `;
}

const refreshing = new Map<string, Promise<string | null>>();

async function refresh(userId: string, refreshToken: string): Promise<string | null> {
    try {
        const next = await refreshCodebergToken(decrypt(refreshToken));
        await saveCodebergToken(userId, next);
        return next.token;
    } catch (e) {
        console.error("Refreshing a Codeberg token failed:", e instanceof Error ? e.message : e);
        return null;
    }
}

export async function codebergToken(userId: string): Promise<string | null> {
    const [row] = await sql`
        SELECT access_token, refresh_token, (expires_at > now() + interval '60 seconds') AS fresh
        FROM codeberg_tokens WHERE user_id = ${userId}
    `;
    if (!row) return null;
    if (row.fresh) return decrypt(row.access_token);
    if (!row.refresh_token) return null;

    let run = refreshing.get(userId);
    if (!run) {
        run = refresh(userId, row.refresh_token).finally(() => refreshing.delete(userId));
        refreshing.set(userId, run);
    }
    return run;
}

async function call<T>(path: string, token: string) {
    const res = await fetch(`${env.CODEBERG_URL}/api/v1${path}`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json", "User-Agent": "kiln" },
        signal: AbortSignal.timeout(15_000),
    });
    return { status: res.status, data: (await res.json().catch(() => null)) as T | null };
}

type Raw = {
    id: number;
    full_name: string;
    html_url: string;
    private: boolean;
    default_branch: string;
    updated_at: string | null;
};

const shape = (r: Raw) => ({
    id: r.id,
    full_name: r.full_name,
    html_url: r.html_url,
    private: r.private,
    default_branch: r.default_branch,
    pushed_at: r.updated_at,
});

export type CodebergRepo = ReturnType<typeof shape>;

export async function listCodebergRepos(token: string, codebergUserId: string): Promise<CodebergRepo[]> {
    const out: CodebergRepo[] = [];
    for (let page = 1; page <= 6; page++) {
        const { status, data } = await call<{ data?: Raw[] }>(
            `/repos/search?uid=${encodeURIComponent(codebergUserId)}&limit=50&page=${page}&sort=updated&order=desc`,
            token,
        );
        if (status === 401) throw new CodebergAccessError("reconnect");
        if (status !== 200 || !data?.data) throw new Error(`Codeberg responded ${status}`);
        out.push(...data.data.map(shape));
        if (data.data.length < 50) break;
    }
    return out;
}

export async function getCodebergRepo(token: string, repoId: string): Promise<CodebergRepo | null> {
    const { status, data } = await call<Raw>(`/repositories/${encodeURIComponent(repoId)}`, token);
    if (status === 404 || status === 403) return null;
    if (status === 401) throw new CodebergAccessError("reconnect");
    if (status !== 200 || !data) throw new Error(`Codeberg responded ${status}`);
    return shape(data);
}
