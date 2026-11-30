<script lang="ts">
    import { ArrowRight, Box, GitBranch, Lock } from "lucide-svelte";
    import type { RepoChoice } from "#lib/wizard.ts";

    let {
        repo,
        name = $bindable(""),
        branch = $bindable(""),
        onchange,
        oncreate,
    }: {
        repo: RepoChoice;
        name?: string;
        branch?: string;
        onchange: () => void;
        oncreate: () => void;
    } = $props();

    let valid = $derived(name.trim().length > 0 && name.trim().length <= 40);

    function submit(e: SubmitEvent) {
        e.preventDefault();
        if (valid) oncreate();
    }
</script>

<form class="panel" onsubmit={submit}>
    <h2>Set up your app</h2>

    <div class="repo">
        <span class="ico"><Box size={18} /></span>
        <span class="info">
            <strong>
                {#if repo.private}<Lock size={13} />{/if}
                {repo.label}
            </strong>
            <small>{repo.kind === "github" ? "From your GitHub" : "Public repository"}</small>
            <small>
                {repo.kind === "github" ? "From your GitHub" : repo.kind === "codeberg" ? "From your Codeberg" : "Public repository"}
            </small>
        </span>
        <button type="button" class="btn sm ghost" onclick={onchange}>Change</button>
    </div>

    <label class="field">
        <span>App name</span>
        <input bind:value={name} placeholder="my-bot" maxlength="40" autocomplete="off" spellcheck="false" required />
    </label>

    <label class="field">
        <span><GitBranch size={13} /> Branch (optional)</span>
        <input bind:value={branch} placeholder={repo.defaultBranch || "main"} spellcheck="false" />
    </label>
    <p class="note">Leave it empty to use the repo's default branch.</p>

    <details class="help">
        <summary>What goes in the repo</summary>
        <p class="note">
            Put a <code>kiln.yml</code> or <code>kiln.toml</code> at the root, next to a <code>Dockerfile</code>:
        </p>
        <pre class="code">run:
  port: 3000            # the port your app listens on
  env:
    NODE_ENV: production
resources:
  memory: 512m
  cpu: 0.5</pre>
        <p class="note">
            To skip building, use <code>image</code> instead of a Dockerfile. Secrets go in the app's Environment
            settings, not in this file.
        </p>
    </details>

    <div class="actions">
        <button class="btn" disabled={!valid}>Create and deploy <ArrowRight size={16} /></button>
    </div>
</form>

<style>
    .repo {
        display: flex;
        align-items: center;
        gap: 0.85rem;
        margin: 1rem 0 1.5rem;
        padding: 0.8rem 1rem;
        border: 2px solid var(--line);
        border-radius: 16px;
    }

    .ico {
        display: grid;
        flex: none;
        place-items: center;
        width: 40px;
        height: 40px;
        border: 2px solid var(--line);
        border-radius: 12px;
        color: var(--accent);
    }

    .info {
        display: grid;
        flex: 1;
        min-width: 0;
    }

    .info strong {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    small {
        color: var(--muted);
    }

    .help {
        margin-top: 1rem;
        color: var(--muted);
        font-size: 0.9rem;
    }

    .help summary {
        cursor: pointer;
    }

    .actions {
        display: flex;
        justify-content: flex-end;
        margin-top: 1.5rem;
    }
</style>
