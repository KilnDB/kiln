import { sql } from "../db";
import { env } from "../env";
import { logActivity } from "./activity";

export const REF_COOKIE = "kiln_ref";

const SALT = process.env.REFERRAL_SALT || crypto.randomUUID();

const BOT =
  /bot|crawl|spider|preview|slurp|facebookexternalhit|embed|discord|slack|telegram|whatsapp/i;

const ID_RE = /^\d{1,18}$/;

export const refCookie = (value: string, maxAge: number) =>
  `${REF_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${env.isProd ? "; Secure" : ""}`;

export async function publicReferrer(
  id: string,
): Promise<{ username: string; avatar_url: string | null } | null> {
  if (!ID_RE.test(id)) return null;

  const [row] =
    await sql`SELECT username, avatar_url FROM users WHERE id = ${id} AND referral_public = true`;
  return row
    ? {
        username: row.username as string,
        avatar_url: (row.avatar_url as string | null) ?? null,
      }
    : null;
}

export async function setReferralPublic(userId: string, value: boolean) {
  await sql`UPDATE users SET referral_public = ${value} WHERE id = ${userId}`;
}

export async function clickReferral(
  referrerId: string,
  ip: string,
  userAgent: string | null,
) {
  try {
    if (!ID_RE.test(referrerId) || (userAgent && BOT.test(userAgent))) return;

    const visitor = new Bun.CryptoHasher("sha256")
      .update(`${SALT}|${ip}`)
      .digest("hex")
      .slice(0, 32);
    await sql`
            INSERT INTO referral_clicks (referrer_id, visitor)
            SELECT id, ${visitor} FROM users WHERE id = ${referrerId}
            ON CONFLICT DO NOTHING
        `;

    if (Math.random() < 0.01)
      await sql`DELETE FROM referral_clicks WHERE day < current_date - 90`;
  } catch (e) {
    console.error(
      "[referrals] counting a visit failed:",
      e instanceof Error ? e.message : e,
    );
  }
}

export async function recordReferral(
  newUser: { id: string; username: string },
  cookie: string | null,
) {
  try {
    if (!cookie || !ID_RE.test(cookie) || cookie === newUser.id) return;

    const [referrer] = await sql`SELECT id FROM users WHERE id = ${cookie}`;
    if (!referrer) return;

    const added = await sql`
            INSERT INTO referrals (referrer_id, referred_id)
            VALUES (${cookie}, ${newUser.id})
            ON CONFLICT (referred_id) DO NOTHING
            RETURNING id
        `;
    if (added.length === 0) return;

    logActivity({
      userId: String(referrer.id),
      kind: "referral.joined",
      detail: { username: newUser.username },
      notify: true,
    });
  } catch (e) {
    console.error(
      "[referrals] recording a referral failed:",
      e instanceof Error ? e.message : e,
    );
  }
}

export async function listReferrals(userId: string) {
  await sql`UPDATE users SET referral_public = true WHERE id = ${userId} AND referral_public IS NULL`;

  const [me] =
    await sql`SELECT referral_public FROM users WHERE id = ${userId}`;
  const [counts] = await sql`
        SELECT (SELECT count(*)::int FROM referral_clicks WHERE referrer_id = ${userId}) AS clicks,
               (SELECT count(*)::int FROM referrals WHERE referrer_id = ${userId}) AS signups
    `;

  const rows = await sql`
        SELECT u.username, u.avatar_url, r.created_at
        FROM referrals r
        JOIN users u ON u.id = r.referred_id
        WHERE r.referrer_id = ${userId}
        ORDER BY r.created_at DESC
        LIMIT 200
    `;

  return {
    link: `${env.FRONTEND_URL}/r/${userId}`,
    public: !!me?.referral_public,
    clicks: counts.clicks as number,
    signups: counts.signups as number,
    referrals: rows.map(
      (r: {
        username: string;
        avatar_url: string | null;
        created_at: string;
      }) => ({
        username: r.username,
        avatar_url: r.avatar_url,
        joined_at: r.created_at,
      }),
    ),
  };
}
