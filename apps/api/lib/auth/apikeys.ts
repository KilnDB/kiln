import { sql } from "../db";
import { BannedError } from "./roles";
import { ScopeError, parseScopes, scopeForPath, type Scope } from "./scopes";
import { getSessionUser, randomToken, type User } from "./session";
import { TosRequiredError, hasAcceptedTerms } from "./terms";

const KEY_PREFIX = "kiln_";
export const MAX_KEYS = 10;

function hashKey(key: string) {
    return new Bun.CryptoHasher("sha256").update(key).digest("hex");
}

export type KeyInfo = {
    id: string;
    name: string;
    prefix: string;
    scopes: Scope[];
    created_at: Date;
    last_used_at: Date | null;
};

const toInfo = (row: any): KeyInfo => ({
    id: row.id,
    name: row.name,
    prefix: row.prefix,
    scopes: parseScopes(row.scopes),
    created_at: row.created_at,
    last_used_at: row.last_used_at,
});

export async function listApiKeys(userId: string): Promise<KeyInfo[]> {
    const rows = await sql`
        SELECT id, name, prefix, scopes, created_at, last_used_at
        FROM api_keys WHERE user_id = ${userId} ORDER BY created_at DESC
    `;
    return rows.map(toInfo);
}

export async function createApiKey(userId: string, name: string, scopes: Scope[]) {
    const key = `${KEY_PREFIX}${randomToken()}`;
    const id = Buffer.from(crypto.getRandomValues(new Uint8Array(6))).toString("hex");

    const [row] = await sql`
        INSERT INTO api_keys (id, user_id, name, key_hash, prefix, scopes)
        VALUES (${id}, ${userId}, ${name}, ${hashKey(key)}, ${key.slice(0, 11)}, ${scopes.join(",")})
        RETURNING id, name, prefix, scopes, created_at, last_used_at
    `;
    return { key, info: toInfo(row) };
}

export async function deleteApiKey(userId: string, id: string): Promise<{ name: string } | null> {
    const [row] = await sql`DELETE FROM api_keys WHERE id = ${id} AND user_id = ${userId} RETURNING name`;
    return row ? { name: row.name as string } : null;
}

function bearerToken(req: Request): string | null {
    const header = req.headers.get("authorization");
    if (!header) return null;
    const [scheme, token] = header.split(" ");
    return scheme?.toLowerCase() === "bearer" && token?.startsWith(KEY_PREFIX) ? token : null;
}

async function getApiKeyAuth(token: string): Promise<{ user: User; scopes: Scope[] } | null> {
    const [row] = await sql`
        SELECT u.id, u.github_id, u.username, u.name, u.email, u.avatar_url, u.role,
               k.id AS key_id, k.scopes
        FROM api_keys k
        JOIN users u ON u.id = k.user_id
        WHERE k.key_hash = ${hashKey(token)}
    `;
    if (!row) return null;

    void (async () => {
        try {
            await sql`
                UPDATE api_keys SET last_used_at = now()
                WHERE id = ${row.key_id} AND (last_used_at IS NULL OR last_used_at < now() - interval '1 minute')
            `;
        } catch {}
    })();

    const { key_id: _keyId, scopes, ...user } = row;
    return { user: user as User, scopes: parseScopes(scopes) };
}

export async function getAuthUser(req: Request): Promise<User | null> {
    const token = bearerToken(req);
    let user: User | null;
    let scopes: Scope[] | null = null;

    if (token) {
        const found = await getApiKeyAuth(token);
        user = found?.user ?? null;
        scopes = found?.scopes ?? null;
    } else {
        user = await getSessionUser(req);
    }

    if (user?.role === "banned") throw new BannedError();

    if (scopes) {
        const needed = scopeForPath(new URL(req.url).pathname);
        if (needed && !scopes.includes(needed)) throw new ScopeError(needed);
    }

    if (user && !(await hasAcceptedTerms(user.id))) throw new TosRequiredError();
    return user;
}
