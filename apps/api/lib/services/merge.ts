import { sql } from "../db";
import { logActivity } from "./activity";

export class MergeError extends Error {}

export type MergeSide = {
    id: string;
    username: string;
    avatar_url: string | null;
    role: string | null;
    providers: string[];
    counts: { databases: number; apps: number; files: number; keys: number };
};

async function side(id: string): Promise<MergeSide | null> {
    const [u] = await sql`SELECT id, username, avatar_url, role FROM users WHERE id = ${id}`;
    if (!u) return null;

    const [c] = await sql`
        SELECT (SELECT count(*)::int FROM databases WHERE user_id = ${id}) AS databases,
               (SELECT count(*)::int FROM apps WHERE user_id = ${id}) AS apps,
               (SELECT count(*)::int FROM images WHERE user_id = ${id}) AS files,
               (SELECT count(*)::int FROM api_keys WHERE user_id = ${id}) AS keys
    `;
    const logins = await sql`SELECT provider FROM identities WHERE user_id = ${id} ORDER BY provider`;

    return {
        id: String(u.id),
        username: u.username,
        avatar_url: u.avatar_url,
        role: u.role,
        providers: logins.map((r: { provider: string }) => r.provider),
        counts: c,
    };
}

export async function previewMerge(intoId: string, fromId: string) {
    const [into, from] = await Promise.all([side(intoId), side(fromId)]);
    if (!into || !from) return null;

    const problems: string[] = [];
    if (into.id === from.id) problems.push("Pick two different accounts");
    if (from.role === "admin") problems.push(`@${from.username} is an admin, remove their admin role first`);
    if (from.role === "banned" || into.role === "banned") problems.push("Unban a banned account before merging it");

    const shared = from.providers.filter((p) => into.providers.includes(p));
    if (shared.length > 0) {
        problems.push(
            `Both accounts already have a ${shared.join(" and ")} login, and an account keeps one login per provider`,
        );
    }

    return { into, from, problems };
}

const quote = (name: string) => `"${name.replace(/"/g, '""')}"`;

const NOT_MOVED = new Set(["sessions", "identities"]);

export async function mergeUsers(preview: NonNullable<Awaited<ReturnType<typeof previewMerge>>>, adminName: string) {
    if (preview.problems.length > 0) throw new MergeError(preview.problems[0]!);

    const { into, from } = preview;
    const renamed: string[] = [];

    await sql.begin(async (tx) => {
        await tx`DELETE FROM sessions WHERE user_id = ${from.id}`;

        for (const table of ["databases", "apps"] as const) {
            const mine = await tx.unsafe(`SELECT name FROM ${table} WHERE user_id = $1`, [into.id]);
            const taken = new Set<string>(mine.map((r: { name: string }) => r.name));
            const theirs = await tx.unsafe(`SELECT id, name FROM ${table} WHERE user_id = $1`, [from.id]);

            for (const row of theirs as { id: string; name: string }[]) {
                if (!taken.has(row.name)) {
                    taken.add(row.name);
                    continue;
                }
                let next = `${row.name} (@${from.username})`;
                for (let n = 2; taken.has(next); n++) next = `${row.name} (@${from.username} ${n})`;
                taken.add(next);

                await tx.unsafe(`UPDATE ${table} SET name = $1 WHERE id = $2`, [next, row.id]);
                renamed.push(`${row.name} → ${next}`);
            }
        }

        await tx`UPDATE identities SET user_id = ${into.id} WHERE user_id = ${from.id}`;

        const [old] = await tx`SELECT github_id FROM users WHERE id = ${from.id}`;
        if (old?.github_id) {
            await tx`UPDATE users SET github_id = NULL WHERE id = ${from.id}`;
            await tx`UPDATE users SET github_id = ${old.github_id} WHERE id = ${into.id} AND github_id IS NULL`;
        }

        const refs = await tx`
            SELECT cl.relname AS tbl, a.attname AS col
            FROM pg_constraint c
            JOIN pg_class cl ON cl.oid = c.conrelid
            JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
            WHERE c.contype = 'f' AND c.confrelid = 'users'::regclass AND array_length(c.conkey, 1) = 1
        `;

        for (const { tbl, col } of refs as { tbl: string; col: string }[]) {
            if (NOT_MOVED.has(tbl)) continue;

            const rows = await tx.unsafe(`SELECT ctid::text AS pos FROM ${quote(tbl)} WHERE ${quote(col)} = $1`, [from.id]);
            for (const { pos } of rows as { pos: string }[]) {
                try {
                    await tx.savepoint(async (sp) => {
                        await sp.unsafe(`UPDATE ${quote(tbl)} SET ${quote(col)} = $1 WHERE ctid = $2::tid`, [into.id, pos]);
                    });
                } catch {
                    /* buh */
                }
            }
        }

        const [left] = await tx`
            SELECT (SELECT count(*)::int FROM databases WHERE user_id = ${from.id}) AS databases,
                   (SELECT count(*)::int FROM apps WHERE user_id = ${from.id}) AS apps,
                   (SELECT count(*)::int FROM images WHERE user_id = ${from.id}) AS files
        `;
        if (left.databases + left.apps + left.files > 0) {
            throw new MergeError("Some databases, apps or files couldn't be moved, so nothing was changed");
        }

        await tx`DELETE FROM users WHERE id = ${from.id}`;
    });

    console.log(`[admin] ${adminName} merged ${from.username} (${from.id}) into ${into.username} (${into.id})`);
    logActivity({
        userId: into.id,
        kind: "account.merged",
        detail: { from: from.username, by: adminName },
        notify: true,
    });

    return { moved: from.counts, renamed };
}
