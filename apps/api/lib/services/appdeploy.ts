import { sql } from "../db";
import { logActivity } from "./activity";
import { GithubAccessError, getRepo, getToken } from "./github";
import { runner } from "./runner";
import { decrypt } from "./secrets";

export type AppRow = {
    id: string;
    user_id: string;
    name: string;
    slug: string;
    repo_url: string;
    repo_ref: string | null;
    created_at: Date;
    github_repo_id: string | null;
    github_hook_id: string | null;
    repo_private: boolean;
    auto_deploy: boolean;
};

export const LIMITS = { memoryMb: 1024, cpus: 1 };

export async function deployApp(app: AppRow, opts: { queue?: boolean; trigger?: "create" } = {}) {
    const rows = await sql`SELECT key, value FROM app_env WHERE app_id = ${app.id}`;
    const vars: Record<string, string> = {};
    for (const r of rows) vars[r.key] = decrypt(r.value);

    let token: string | undefined;
    if (app.github_repo_id) {
        const t = await getToken(app.user_id);
        if (!t) throw new GithubAccessError("Your GitHub connection is missing. Reconnect GitHub, then deploy again.");
        await getRepo(t, app.github_repo_id);
        token = t;
    }

    const result = await runner.deploy(app.id, {
        slug: app.slug,
        repo: { url: app.repo_url, ref: app.repo_ref, token },
        env: vars,
        limits: LIMITS,
        queue: opts.queue,
    });

    if (opts.trigger !== "create") {
        logActivity({
            userId: app.user_id,
            kind: "app.deploy_started",
            target: { type: "app", id: app.id, name: app.name },
            detail: { trigger: opts.queue ? "push" : "manual" },
        });
    }

    return result;
}