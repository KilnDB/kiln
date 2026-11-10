import { sql } from "../db";
import { env } from "../env";
import { serializeCookie } from "../http";
import { randomToken, type User } from "../auth/session";

export const TOKEN_RE = /^kilnbeta_[A-Za-z0-9_-]{20,80}$/;
export const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

export const hashToken = (token: string) => new Bun.CryptoHasher("sha256").update(token).digest("hex");
export const newToken = () => `kilnbeta_${randomToken()}`;
export const inviteUrl = (token: string) => `${env.FRONTEND_URL.replace(/\/$/, "")}/beta/${token}`;

export const BETA_COOKIE = "beta_invite";
export const betaCookie = (value: string, maxAge = 3600) =>
    serializeCookie(BETA_COOKIE, value, { maxAge, secure: env.isProd });

export function maskEmail(email: string): string {
    const [name = "", domain = ""] = email.split("@");
    return `${name.slice(0, 1)}***@${domain}`;
}

export type Redeem = "granted" | "admin" | "invalid" | "mismatch" | "banned";

export async function redeemBetaInvite(token: string, user: User, verifiedEmails: string[]): Promise<Redeem> {
    if (!TOKEN_RE.test(token)) return "invalid";

    const th = hashToken(token);
    const [invite] = await sql`
        SELECT id, email FROM beta_invites
        WHERE token_hash = ${th} AND used_at IS NULL AND expires_at > now()
    `;
    if (!invite) return "invalid";

    if (!verifiedEmails.includes(String(invite.email).toLowerCase())) return "mismatch";
    if (user.role === "banned") return "banned";

    const [claimed] = await sql`
        UPDATE beta_invites SET used_at = now(), used_by = ${user.id}
        WHERE id = ${invite.id} AND used_at IS NULL
        RETURNING id
    `;
    if (!claimed) return "invalid";

    if (user.role === "admin") return "admin";

    await sql`UPDATE users SET role = 'beta', updated_at = now() WHERE id = ${user.id}`;
    return "granted";
}
