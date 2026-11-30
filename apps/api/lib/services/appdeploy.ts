import { sql } from "../db";
import { logActivity } from "./activity";
import { CodebergAccessError, codebergToken } from "./codeberg-repos";
import { GithubAccessError, installationToken } from "./github-app";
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
    github_installation_id: string | null;
    github_repo_id: string | null;
    repo_private: boolean;
    auto_deploy: boolean;
    provider: string;
    codeberg_repo_id: string | null;
    webhook_secret: string | null;
};

export const LIMITS = { memoryMb: 1024, cpus: 1 };

export async function deployApp(app: AppRow, opts: { queue?: boolean; trigger?: "create" } = {}) {
    const rows = await sql`SELECT key, value FROM app_env WHERE app_id = ${app.id}`;
    const vars: Record<string, string> = {};
    for (const r of rows) vars[r.key] = decrypt(r.value);

    let token: string | undefined;
    if (app.github_repo_id) {
        if (!app.github_installation_id) {
            throw new GithubAccessError("This app was linked before Kiln moved to a GitHub App");
        }
        token = await installationToken(app.github_installation_id, app.github_repo_id);
    } else if (app.codeberg_repo_id) {
        token = (await codebergToken(app.user_id)) ?? undefined;
        if (!token) throw new CodebergAccessError("Your Codeberg connection expired");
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
