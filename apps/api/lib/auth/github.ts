import { env } from "../env";

export type GithubUser = {
    id: number;
    login: string;
    name: string | null;
    email: string | null;
    avatar_url: string | null;
};

export function getAuthorizeUrl(state: string) {
    const params = new URLSearchParams({
        client_id: env.GITHUB_CLIENT_ID,
        redirect_uri: env.GITHUB_REDIRECT_URI,
        scope: "read:user user:email",
        state,
    });
    return `https://github.com/login/oauth/authorize?${params}`;
}

export async function exchangeCodeForToken(code: string): Promise<string> {
    const res = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            client_id: env.GITHUB_CLIENT_ID,
            client_secret: env.GITHUB_CLIENT_SECRET,
            code,
            redirect_uri: env.GITHUB_REDIRECT_URI,
        }),
    });

    const data = (await res.json()) as {
        access_token?: string;
        error?: string;
    };
    if (!data.access_token) {
        throw new Error(`GitHub token exchange failed: ${data.error ?? res.status}`);
    }
    return data.access_token;
}

const githubHeaders = (token: string) => ({
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "bun-api",
});

export async function fetchGithubUser(token: string): Promise<GithubUser> {
    const res = await fetch("https://api.github.com/user", {
        headers: githubHeaders(token),
    });
    if (!res.ok) throw new Error(`GitHub /user failed: ${res.status}`);
    const user = (await res.json()) as GithubUser;

    if (!user.email) {
        const emailRes = await fetch("https://api.github.com/user/emails", {
            headers: githubHeaders(token),
        });
        if (emailRes.ok) {
            const emails = (await emailRes.json()) as {
                email: string;
                primary: boolean;
                verified: boolean;
            }[];
            user.email = emails.find((e) => e.primary && e.verified)?.email ?? null;
        }
    }
    return user;
}

export async function fetchVerifiedEmails(token: string): Promise<string[]> {
    const res = await fetch("https://api.github.com/user/emails", { headers: githubHeaders(token) });
    if (!res.ok) return [];
    const emails = (await res.json()) as { email: string; verified: boolean }[];
    return emails.filter((e) => e.verified).map((e) => e.email.toLowerCase());
}
