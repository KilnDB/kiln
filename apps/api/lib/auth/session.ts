import { sql } from "../db";
import { env } from "../env";
import { getCookie, serializeCookie } from "../http";
import type { GithubUser } from "./github";
import { TOS_VERSION } from "./terms";

export const SESSION_COOKIE = "session";
export const STATE_COOKIE = "oauth_state";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; /* 30 days */

export type User = {
    id: string;
    github_id: string;
    username: string;
    name: string | null;
    email: string | null;
    avatar_url: string | null;
    role: string | null;
    tos_accepted: boolean;
};

function hashToken(token: string) {
    return new Bun.CryptoHasher("sha256").update(token).digest("hex");
}

export function randomToken() {
    return Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
}

export async function upsertUser(gh: GithubUser): Promise<User> {
    const [user] = await sql`
        INSERT INTO users (github_id, username, name, email, avatar_url)
        VALUES (${gh.id}, ${gh.login}, ${gh.name}, ${gh.email}, ${gh.avatar_url})
        ON CONFLICT (github_id) DO UPDATE SET
            username   = EXCLUDED.username,
            name       = EXCLUDED.name,
            email      = EXCLUDED.email,
            avatar_url = EXCLUDED.avatar_url,
            updated_at = now()
        RETURNING id, github_id, username, name, email, avatar_url, role,
                  COALESCE(tos_version = ${TOS_VERSION}, false) AS tos_accepted
    `;
    return user;
}

export async function createSession(userId: string): Promise<string> {
    const token = randomToken();
    await sql`
        INSERT INTO sessions (id, user_id, expires_at)
        VALUES (${hashToken(token)}, ${userId}, now() + ${SESSION_TTL_SECONDS} * interval '1 second')
    `;
    return token;
}

export async function getSessionUser(req: Request): Promise<User | null> {
    const token = getCookie(req, SESSION_COOKIE);
    if (!token) return null;

    const [user] = await sql`
        SELECT u.id, u.github_id, u.username, u.name, u.email, u.avatar_url, u.role,
               COALESCE(u.tos_version = ${TOS_VERSION}, false) AS tos_accepted
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.id = ${hashToken(token)} AND s.expires_at > now()
    `;
    return user ?? null;
}

export async function deleteSession(req: Request) {
    const token = getCookie(req, SESSION_COOKIE);
    if (token) await sql`DELETE FROM sessions WHERE id = ${hashToken(token)}`;
}

export const sessionCookie = (token: string) =>
    serializeCookie(SESSION_COOKIE, token, {
        maxAge: SESSION_TTL_SECONDS,
        secure: env.isProd,
    });

export const clearSessionCookie = () =>
    serializeCookie(SESSION_COOKIE, "", { maxAge: 0, secure: env.isProd });

export const stateCookie = (state: string) =>
    serializeCookie(STATE_COOKIE, state, { maxAge: 600, secure: env.isProd });

export const clearStateCookie = () =>
    serializeCookie(STATE_COOKIE, "", { maxAge: 0, secure: env.isProd });