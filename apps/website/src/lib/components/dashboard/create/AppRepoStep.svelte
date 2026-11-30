<script lang="ts">
    import { onMount, untrack } from "svelte";
    import { ArrowRight } from "lucide-svelte";
    import GithubRepoPicker from "#lib/components/dashboard/panels/GithubRepoPicker.svelte";
    import CodebergRepoPicker from "#lib/components/dashboard/create/CodebergRepoPicker.svelte";
    import { api, type CodebergRepo, type GithubRepo } from "#lib/api.ts";
    import { parseRepoUrl, type RepoChoice } from "#lib/wizard.ts";

    let {
        note = "",
        selected = null,
        oncontinue,
    }: { note?: string; selected?: RepoChoice | null; oncontinue: (repo: RepoChoice) => void } = $props();

    type Tab = "github" | "codeberg" | "url";

    const initial = untrack(() => selected);

    let tab = $state<Tab>(initial?.kind === "url" ? "url" : initial?.kind === "codeberg" ? "codeberg" : "github");
    let github = $state<{ installationId: string; repo: GithubRepo } | null>(null);
    let codeberg = $state<CodebergRepo | null>(null);
    let urlInput = $state(initial?.kind === "url" ? initial.url : "");
    let providers = $state<string[]>(["github"]);

    onMount(async () => {
        try {
            providers = (await api<{ providers: string[] }>("/auth/providers")).providers;
        } catch {}
    });

    let parsed = $derived(parseRepoUrl(urlInput));
    let ready = $derived(tab === "github" ? !!github : tab === "codeberg" ? !!codeberg : !!parsed);
    let label = $derived(
        tab === "github" ? github?.repo.full_name : tab === "codeberg" ? codeberg?.full_name : parsed?.label,
    );

    function next() {
        if (tab === "github" && github) {
            oncontinue({
                kind: "github",
                installation: github.installationId,
                repoId: String(github.repo.id),
                label: github.repo.full_name,
                private: github.repo.private,
                defaultBranch: github.repo.default_branch,
            });
        } else if (tab === "codeberg" && codeberg) {
            oncontinue({
                kind: "codeberg",
                repoId: String(codeberg.id),
                label: codeberg.full_name,
                private: codeberg.private,
                defaultBranch: codeberg.default_branch,
            });
        } else if (tab === "url" && parsed) {
            oncontinue({ kind: "url", url: parsed.url, label: parsed.label, private: false, defaultBranch: "" });
        }
    }
</script>

<div class="panel">
    <h2>Choose a repository</h2>
    <p class="note">Kiln builds your app from a Git repo.</p>

    {#if note}<div class="alert flash" class:bad={/(wrong|expired|didn't|already|isn't)/i.test(note)}>{note}</div>{/if}

    <div class="row tabs">
        <button type="button" class="btn sm" class:ghost={tab !== "github"} onclick={() => (tab = "github")}>
            GitHub
        </button>
        {#if providers.includes("codeberg")}
            <button type="button" class="btn sm" class:ghost={tab !== "codeberg"} onclick={() => (tab = "codeberg")}>
                Codeberg
            </button>
        {/if}
        <button type="button" class="btn sm" class:ghost={tab !== "url"} onclick={() => (tab = "url")}>
            Public repo URL
        </button>
    </div>

    {#if tab === "github"}
        <GithubRepoPicker onpick={(p) => (github = p)} />
    {:else if tab === "codeberg"}
        <CodebergRepoPicker onpick={(p) => (codeberg = p)} />
    {:else}
        <label class="field">
            <span>Public repo</span>
            <input bind:value={urlInput} placeholder="https://github.com/you/app or https://codeberg.org/you/app" spellcheck="false" />
        </label>
        {#if urlInput.trim() && !parsed}
            <p class="note bad">Use a link like https://github.com/owner/repo or https://codeberg.org/owner/repo</p>
        {:else}
            <p class="note">
                Apps made this way can't use private repos. GitHub apps from a connected account redeploy on push, and
                Codeberg apps can too once you add the webhook shown on the app's page.
            </p>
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
        color: #2f9e4a;
    }

    .flash.bad {
        border-color: rgba(229, 103, 93, 0.5);
        color: #e5675d;
    }

    .bad {
        color: #e5675d;
    }

    .actions {
        display: flex;
        justify-content: flex-end;
        margin-top: 1.5rem;
    }
</style>

