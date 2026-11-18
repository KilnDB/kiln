<script lang="ts">
    import { untrack } from "svelte";
    import { ArrowRight } from "lucide-svelte";
    import GithubRepoPicker from "#lib/components/dashboard/panels/GithubRepoPicker.svelte";
    import type { GithubRepo } from "#lib/api.ts";
    import { parseGithubUrl, type RepoChoice } from "#lib/wizard.ts";

    let {
        note = "",
        selected = null,
        oncontinue,
    }: { note?: string; selected?: RepoChoice | null; oncontinue: (repo: RepoChoice) => void } = $props();

    const initial = untrack(() => selected);

    let tab = $state<"github" | "url">(initial?.kind === "url" ? "url" : "github");
    let picked = $state<{ installationId: string; repo: GithubRepo } | null>(null);
    let urlInput = $state(initial?.kind === "url" ? initial.url : "");

    let parsed = $derived(parseGithubUrl(urlInput));
    let ready = $derived(tab === "github" ? !!picked : !!parsed);
    let label = $derived(tab === "github" ? picked?.repo.full_name : parsed?.label);

    function next() {
        if (tab === "github" && picked) {
            oncontinue({
                kind: "github",
                installation: picked.installationId,
                repoId: String(picked.repo.id),
                label: picked.repo.full_name,
                private: picked.repo.private,
                defaultBranch: picked.repo.default_branch,
            });
        } else if (tab === "url" && parsed) {
            oncontinue({ kind: "url", url: parsed.url, label: parsed.label, private: false, defaultBranch: "" });
        }
    }
</script>

<div class="panel">
    <h2>Choose a repository</h2>
    <p class="note">Kiln builds your app from a GitHub repo.</p>

    {#if note}<div class="alert flash">{note}</div>{/if}

    <div class="row tabs">
        <button type="button" class="btn sm" class:ghost={tab !== "github"} onclick={() => (tab = "github")}>
            My GitHub repos
        </button>
        <button type="button" class="btn sm" class:ghost={tab !== "url"} onclick={() => (tab = "url")}>
            Public repo URL
        </button>
    </div>

    {#if tab === "github"}
        <GithubRepoPicker onpick={(p) => (picked = p)} />
    {:else}
        <label class="field">
            <span>Public GitHub repo</span>
            <input bind:value={urlInput} placeholder="https://github.com/you/your-app" spellcheck="false" />
        </label>
        {#if urlInput.trim() && !parsed}
            <p class="note bad">Use a link like https://github.com/owner/repo</p>
        {:else}
            <p class="note">Apps made this way can't redeploy on push. Use "My GitHub repos" for that.</p>
        {/if}
    {/if}

    <div class="actions">
        <button class="btn" disabled={!ready} onclick={next}>
            {ready ? `Continue with ${label}` : "Pick a repository"}
            <ArrowRight size={16} />
        </button>
    </div>
</div>

<style>
    .tabs {
        margin: 1rem 0;
    }

    .flash {
        border-color: rgba(143, 214, 148, 0.45);
        color: #8fd694;
    }

    .bad {
        color: #ff8a80;
    }

    .actions {
        display: flex;
        justify-content: flex-end;
        margin-top: 1.5rem;
    }
</style>
