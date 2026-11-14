import { sql } from "../db";
import { getSessionUser, randomToken, type User } from "./session";
import { BannedError } from "./roles";
import { TosRequiredError, hasAcceptedTerms } from "./terms";

const KEY_PREFIX = "kiln_";

function hashKey(key: string) {
    return new Bun.CryptoHasher("sha256").update(key).digest("hex");
}

function bearerToken(req: Request): string | null {
    const header = req.headers.get("authorization");
    if (!header) return null;
    const [scheme, token] = header.split(" ");
    return scheme?.toLowerCase() === "bearer" && token ? token : null;
}

export async function regenerateApiKey(userId: string) {
    const key = `${KEY_PREFIX}${randomToken()}`;
    const [row] = await sql`
        INSERT INTO api_keys (user_id, key_hash, prefix)
        VALUES (${userId}, ${hashKey(key)}, ${key.slice(0, 11)})
        ON CONFLICT (user_id) DO UPDATE SET
            key_hash     = EXCLUDED.key_hash,
            prefix       = EXCLUDED.prefix,
            created_at   = now(),
            last_used_at = NULL
        RETURNING prefix, created_at
    `;
    return { key, prefix: row.prefix as string, created_at: row.created_at as Date };
}

export async function getApiKeyInfo(userId: string) {
    const [row] = await sql`
        SELECT prefix, created_at, last_used_at FROM api_keys WHERE user_id = ${userId}
    `;
    return row ?? null;
}

export async function deleteApiKey(userId: string): Promise<boolean> {
    const rows = await sql`DELETE FROM api_keys WHERE user_id = ${userId} RETURNING user_id`;
    return rows.length > 0;
}

async function getApiKeyUser(token: string): Promise<User | null> {
    if (!token.startsWith(KEY_PREFIX)) return null;

    const [user] = await sql`
        SELECT u.id, u.github_id, u.username, u.name, u.email, u.avatar_url, u.role
        FROM api_keys k
        JOIN users u ON u.id = k.user_id
        WHERE k.key_hash = ${hashKey(token)}
    `;
    if (!user) return null;

    void (async () => {
        try {
            await sql`
                UPDATE api_keys SET last_used_at = now()
                WHERE user_id = ${user.id}
                  AND (last_used_at IS NULL OR last_used_at < now() - interval '1 minute')
            `;
        } catch {}
    })();

    return user;
}

export async function getAuthUser(req: Request): Promise<User | null> {
    const token = bearerToken(req);
    const user = token ? await getApiKeyUser(token) : await getSessionUser(req);
    if (user?.role === "banned") throw new BannedError();
    if (user && !(await hasAcceptedTerms(user.id))) throw new TosRequiredError();
    return user;
}