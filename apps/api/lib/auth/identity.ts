import { sql } from "../db";
import type { Profile, Provider } from "./providers";
import type { User } from "./session";
import { TOS_VERSION } from "./terms";

async function userById(id: string): Promise<User> {
    const [user] = await sql`
        SELECT id, github_id, username, name, email, avatar_url, role,
               COALESCE(tos_version = ${TOS_VERSION}, false) AS tos_accepted
        FROM users WHERE id = ${id}
    `;
    return user;
}

const isDuplicate = (e: unknown) => String((e as { code?: unknown })?.code) === "23505";

export async function loginWith(p: Profile): Promise<{ user: User; created: boolean }> {
    for (let attempt = 0; attempt < 2; attempt++) {
        const [found] = await sql`
            SELECT user_id FROM identities WHERE provider = ${p.provider} AND provider_id = ${p.id}
        `;

        if (found) {
            const userId = String(found.user_id);

            await sql`
                UPDATE identities SET username = ${p.login}, email = ${p.email}, avatar_url = ${p.avatar_url}
                WHERE provider = ${p.provider} AND provider_id = ${p.id}
            `;

            await sql`
                UPDATE users
                SET username = ${p.login}, name = ${p.name}, email = ${p.email}, avatar_url = ${p.avatar_url}, updated_at = now()
                WHERE id = ${userId} AND primary_provider = ${p.provider}
            `;
            return { user: await userById(userId), created: false };
        }

        try {
            const id = await sql.begin(async (tx) => {
                const [created] = await tx`
                    INSERT INTO users (github_id, username, name, email, avatar_url, primary_provider)
                    VALUES (${p.provider === "github" ? Number(p.id) : null}, ${p.login}, ${p.name}, ${p.email},
                            ${p.avatar_url}, ${p.provider})
                    RETURNING id
                `;
                await tx`
                    INSERT INTO identities (provider, provider_id, user_id, username, email, avatar_url)
                    VALUES (${p.provider}, ${p.id}, ${created.id}, ${p.login}, ${p.email}, ${p.avatar_url})
                `;
                return String(created.id);
            });
            return { user: await userById(id), created: true };
        } catch (e) {
            if (!isDuplicate(e)) throw e;
        }
    }
    throw new Error("Couldn't create the account");
}

export async function linkIdentity(userId: string, p: Profile): Promise<"ok" | "taken" | "have"> {
    const [owner] = await sql`SELECT user_id FROM identities WHERE provider = ${p.provider} AND provider_id = ${p.id}`;
    if (owner) return String(owner.user_id) === userId ? "ok" : "taken";

    const [mine] = await sql`SELECT 1 AS x FROM identities WHERE user_id = ${userId} AND provider = ${p.provider}`;
    if (mine) return "have";

    try {
        await sql.begin(async (tx) => {
            await tx`
                INSERT INTO identities (provider, provider_id, user_id, username, email, avatar_url)
                VALUES (${p.provider}, ${p.id}, ${userId}, ${p.login}, ${p.email}, ${p.avatar_url})
            `;
            if (p.provider === "github") {
                await tx`UPDATE users SET github_id = ${Number(p.id)} WHERE id = ${userId} AND github_id IS NULL`;
            }
        });
    } catch (e) {
        if (isDuplicate(e)) return "taken";
        throw e;
    }
    return "ok";
}

export async function unlinkIdentity(userId: string, provider: Provider): Promise<"ok" | "last" | "missing"> {
    const rows = await sql`SELECT provider FROM identities WHERE user_id = ${userId}`;
    if (!rows.some((r: { provider: string }) => r.provider === provider)) return "missing";
    if (rows.length < 2) return "last";

    await sql.begin(async (tx) => {
        await tx`DELETE FROM identities WHERE user_id = ${userId} AND provider = ${provider}`;

        if (provider === "github") {
            await tx`UPDATE users SET github_id = NULL WHERE id = ${userId}`;
            await tx`DELETE FROM github_installations WHERE user_id = ${userId}`;
            await tx`DELETE FROM github_tokens WHERE user_id = ${userId}`;
        }

        await tx`
            UPDATE users u
            SET primary_provider = i.provider, username = i.username, email = i.email, avatar_url = i.avatar_url
            FROM identities i
            WHERE u.id = ${userId} AND i.user_id = u.id AND u.primary_provider = ${provider}
        `;
    });
    return "ok";
}

export async function listIdentities(userId: string) {
    const rows = await sql`
        SELECT provider, username, created_at FROM identities WHERE user_id = ${userId} ORDER BY created_at
    `;
    return rows.map((r: { provider: string; username: string; created_at: string }) => ({
        provider: r.provider as Provider,
        username: r.username,
        linked_at: r.created_at,
    }));
}
