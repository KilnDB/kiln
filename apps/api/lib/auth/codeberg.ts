import { env } from "../env";

export const codebergEnabled = () => !!(env.CODEBERG_CLIENT_ID && env.CODEBERG_CLIENT_SECRET);

export function codebergAuthorizeUrl(state: string, scope = "read:user") {
    const params = new URLSearchParams({
        client_id: env.CODEBERG_CLIENT_ID,
        redirect_uri: env.CODEBERG_REDIRECT_URI,
        response_type: "code",
        scope,
        state,
    });
    return `${env.CODEBERG_URL}/login/oauth/authorize?${params}`;
}

export type CodebergTokens = { token: string; refreshToken: string | null; expiresIn: number };

async function tokenRequest(body: Record<string, string>): Promise<CodebergTokens> {
    const res = await fetch(`${env.CODEBERG_URL}/login/oauth/access_token`, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({
            client_id: env.CODEBERG_CLIENT_ID,
            client_secret: env.CODEBERG_CLIENT_SECRET,
            ...body,
        }),
        signal: AbortSignal.timeout(15_000),
    });

    const data = (await res.json().catch(() => null)) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        error?: string;
    } | null;
    if (!data?.access_token) throw new Error(`Codeberg token request failed: ${data?.error ?? res.status}`);

    return { token: data.access_token, refreshToken: data.refresh_token ?? null, expiresIn: data.expires_in ?? 3600 };
}

export const exchangeCodebergFull = (code: string) =>
    tokenRequest({ code, grant_type: "authorization_code", redirect_uri: env.CODEBERG_REDIRECT_URI });

export const refreshCodebergToken = (refreshToken: string) =>
    tokenRequest({ refresh_token: refreshToken, grant_type: "refresh_token" });

export async function exchangeCodebergCode(code: string): Promise<string> {
    return (await exchangeCodebergFull(code)).token;
}

const headers = (token: string) => ({
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
    "User-Agent": "kiln",
});

export async function fetchCodebergUser(token: string) {
    const res = await fetch(`${env.CODEBERG_URL}/api/v1/user`, { headers: headers(token), signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`Codeberg /user failed: ${res.status}`);

    const u = (await res.json()) as {
        id: number;
        login: string;
        full_name?: string;
        email?: string;
        avatar_url?: string;
    };

    const email = u.email && !/@noreply\./i.test(u.email) ? u.email : null;

    return {
        id: String(u.id),
        login: u.login,
        name: u.full_name || null,
        email,
        avatar_url: u.avatar_url || null,
    };
}

export async function fetchCodebergVerifiedEmails(token: string): Promise<string[]> {
    const res = await fetch(`${env.CODEBERG_URL}/api/v1/user/emails`, { headers: headers(token), signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return [];
    const rows = (await res.json()) as { email: string; verified: boolean }[];
    return rows.filter((r) => r.verified).map((r) => r.email.toLowerCase());
}
