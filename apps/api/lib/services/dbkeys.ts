import { sql } from "../db";
import { randomToken } from "../auth/session";
import type { AccessRow } from "./access";

export const DB_KEY_PREFIX = "kilndb_";
const KEY_RE = /^kilndb_[A-Za-z0-9_-]{20,80}$/;
const DB_ID_RE = /^[a-z0-9][a-z0-9-]{2,31}$/;

const hashKey = (key: string) => new Bun.CryptoHasher("sha256").update(key).digest("hex");

export function newDbKey() {
    const key = `${DB_KEY_PREFIX}${randomToken()}`;
    return { key, hash: hashKey(key), prefix: key.slice(0, 13) };
}

export function databaseKeyOf(req: Request): string | null {
    const [scheme, token] = (req.headers.get("authorization") ?? "").split(" ");
    return scheme?.toLowerCase() === "bearer" && token?.startsWith(DB_KEY_PREFIX) ? token : null;
}

export async function getDbByKey(token: string, dbId: string): Promise<AccessRow | null> {
    if (!KEY_RE.test(token) || !DB_ID_RE.test(dbId)) return null;

    const hash = hashKey(token);
    const [row] = await sql`
        SELECT d.*, o.username AS owner_username, 'member' AS access_role
        FROM database_keys k
        JOIN databases d ON d.id = k.db_id
        JOIN users o ON o.id = d.user_id
        WHERE k.key_hash = ${hash} AND k.db_id = ${dbId} AND o.role IS DISTINCT FROM 'banned'
    `;
    if (!row) return null;

    void (async () => {
        try {
            await sql`
                UPDATE database_keys SET last_used_at = now()
                WHERE key_hash = ${hash} AND (last_used_at IS NULL OR last_used_at < now() - interval '1 minute')
            `;
        } catch {}
    })();

    return row as AccessRow;
}
