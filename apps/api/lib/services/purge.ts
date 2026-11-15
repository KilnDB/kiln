import { sql } from "../db";
import { removeContainer } from "./databases";
import { deleteLink, getToken, removeHook } from "./github";
import { deleteFromProcessor } from "./processor";
import { runner } from "./runner";
import { removeDomainsOf } from "../services/domains";

export type PurgeResult =
    | { ok: true; counts: { databases: number; apps: number; files: number }; failures: string[] }
    | { ok: false; failures: string[] };

export async function purgeUser(userId: string, force = false): Promise<PurgeResult> {
    const failures: string[] = [];
    const attempt = async (label: string, fn: () => Promise<unknown>) => {
        try {
            await fn();
        } catch (e) {
            failures.push(`${label}: ${e instanceof Error ? e.message : String(e)}`);
        }
    };

    await sql`DELETE FROM sessions WHERE user_id = ${userId}`;
    await sql`DELETE FROM api_keys WHERE user_id = ${userId}`;

    const dbs = (await sql`
        SELECT name, container, volume FROM databases WHERE user_id = ${userId}
    `) as { name: string; container: string; volume: string }[];
    for (const d of dbs) await attempt(`database ${d.name}`, () => removeContainer(d.container, d.volume));

    const apps = (await sql`
        SELECT id, name, repo_url, github_hook_id FROM apps WHERE user_id = ${userId}
    `) as { id: string; name: string; repo_url: string; github_hook_id: string | null }[];
    const token = await getToken(userId).catch(() => null);
    await removeDomainsOf(apps.map((a) => a.id)).catch(() => {});
    for (const a of apps) {
        await attempt(`app ${a.name}`, () => runner.remove(a.id));
        if (token && a.github_hook_id) {
            await removeHook(token, a.repo_url.replace("https://github.com/", ""), a.github_hook_id);
        }
    }
    await deleteLink(userId).catch(() => {}); /* forgets and revokes the GitHub token */

    const files = (await sql`SELECT id FROM images WHERE user_id = ${userId}`) as { id: string }[];
    for (const f of files) await attempt(`file ${f.id.slice(0, 8)}`, () => deleteFromProcessor(f.id));

    if (failures.length && !force) return { ok: false, failures };

    await sql`DELETE FROM auth_events WHERE user_id = ${userId}`;
    await sql`DELETE FROM users WHERE id = ${userId}`;

    return { ok: true, counts: { databases: dbs.length, apps: apps.length, files: files.length }, failures };
}
