import { sql } from "../db";
import type { Handler } from "../http";
import { NAME_RE, err } from "../services/dbops";
import { withAccess } from "../services/access";
import { newDbKey } from "../services/dbkeys";
import { logActivity } from "../services/activity";

const MAX_KEYS = 5;
const KEY_ID_RE = /^[a-f0-9]{12}$/;

export const dbKeyRoutes: Record<string, Handler> = {
    "GET /db/:id/keys": withAccess("manager", false, async (row) => {
        const keys = await sql`
            SELECT id, name, prefix, created_at, last_used_at
            FROM database_keys WHERE db_id = ${row.id} ORDER BY created_at DESC
        `;
        return Response.json({ keys });
    }),

    "POST /db/:id/keys": withAccess("owner", true, async (row, req, user) => {
        const body = (await req.json().catch(() => null)) as { name?: unknown } | null;
        const name = typeof body?.name === "string" ? body.name.trim() : "";
        if (!NAME_RE.test(name)) return err("Give the key a name", 400);

        const [{ count }] = await sql`SELECT count(*)::int AS count FROM database_keys WHERE db_id = ${row.id}`;
        if (count >= MAX_KEYS) return err(`A database can have up to ${MAX_KEYS} keys`, 400);

        const { key, hash, prefix } = newDbKey();
        const id = Buffer.from(crypto.getRandomValues(new Uint8Array(6))).toString("hex");
        const [created] = await sql`
            INSERT INTO database_keys (id, db_id, name, key_hash, prefix, created_by)
            VALUES (${id}, ${row.id}, ${name}, ${hash}, ${prefix}, ${user.id})
            RETURNING id, name, prefix, created_at
        `;
        logActivity({
            userId: row.user_id,
            kind: "db.key_created",
            target: { type: "database", id: row.id, name: row.name },
            detail: { key: name },
        });
        return Response.json({ key: { ...created, secret: key } }, { status: 201 });
    }),

    "DELETE /db/:id/keys/:keyId": withAccess("owner", true, async (row, _req, _user, ctx) => {
        const keyId = ctx.params.keyId ?? "";
        if (!KEY_ID_RE.test(keyId)) return err("Not found", 404);

        const gone = await sql`DELETE FROM database_keys WHERE id = ${keyId} AND db_id = ${row.id} RETURNING name`;
        if (gone.length === 0) return err("Not found", 404);
        logActivity({
            userId: row.user_id,
            kind: "db.key_revoked",
            target: { type: "database", id: row.id, name: row.name },
            detail: { key: gone[0].name },
        });
        return new Response(null, { status: 204 });
    }),
};
