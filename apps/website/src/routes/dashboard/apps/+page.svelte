<script lang="ts">
    import { onMount } from "svelte";
    import { page } from "$app/state";
    import { goto } from "$app/navigation";
    import { Lock, Rocket } from "lucide-svelte";
    import GithubRepoPicker from "#lib/components/dashboard/panels/GithubRepoPicker.svelte";
    import { api, errMsg, fmtDate, type App, type GithubRepo } from "#lib/api.ts";

    let apps = $state<App[] | null>(null);
    let error = $state("");
    let creating = $state(false);

    let source = $state<"github" | "url">("github");
    let name = $state("");
    let repoUrl = $state("");
    let ref = $state("");
    let picked = $state<{ installationId: string; repo: GithubRepo } | null>(null);

    const NOTES: Record<string, string> = {
        connected: "GitHub connected.",
        requested: "Request sent. Once an organization owner approves it, press Connect GitHub again.",
        denied: "You didn't allow access, so nothing was connected.",
        mismatch: "That GitHub account isn't the one you're logged in with, so nothing was connected.",
        invalid: "That link expired, please try connecting again.",
        error: "Something went wrong connecting GitHub, please try again.",
        login: "Log in first, then connect GitHub.",
        disabled: "GitHub isn't set up on this server.",
    };
    let note = $derived(NOTES[page.url.searchParams.get("github") ?? ""] ?? "");

    onMount(async () => {
        try {
            apps = (await api<{ apps: App[] }>("/apps")).apps;
        } catch (e) {
            error = errMsg(e);
            apps = [];
        }
    });

    $effect(() => {
        if (picked && !name) name = picked.repo.full_name.split("/")[1] ?? "";
    });

    let ready = $derived(!!name.trim() && (source === "github" ? !!picked : !!repoUrl.trim()));

    async function create(e: SubmitEvent) {
        e.preventDefault();
        creating = true;
        error = "";
        try {
            const json =
                source === "github" && picked
                    ? {
                          name,
                          github: {
                              installationId: picked.installationId,
                              repoId: picked.repo.id,
                              ref: ref.trim() || undefined,
                          },
                      }
                    : { name, repo: repoUrl, ref: ref.trim() || undefined };

            const r = await api<{ app: App }>("/apps", { method: "POST", json });
            await goto(`/dashboard/apps/${r.app.id}`);
        } catch (err) {
            error = errMsg(err);
        } finally {
            creating = false;
        }
    }

    const badge = (s: string) => (s === "failed" ? "banned" : s);
</script>

<div class="page-head">
    <div>
        <h1>Apps</h1>
        <p class="sub">Run a container from a GitHub repo, and redeploy it on every push.</p>
    </div>
</div>

{#if note}<div class="alert note-ok">{note}</div>{/if}
{#if error}<div class="alert">{error}</div>{/if}

<form class="panel create" onsubmit={create}>
    <h2>New app</h2>

    <div class="row tabs">
        <button type="button" class="btn sm" class:ghost={source !== "github"} onclick={() => (source = "github")}>
            My GitHub repos
        </button>
        <button type="button" class="btn sm" class:ghost={source !== "url"} onclick={() => (source = "url")}>
            Public repo URL
        </button>
    </div>

    {#if source === "github"}
        <GithubRepoPicker onpick={(p) => (picked = p)} />
    {:else}
        <label class="field">
            <span>Public GitHub repo</span>
            <input bind:value={repoUrl} placeholder="https://github.com/you/your-app" />
        </label>
        <p class="note">Apps made this way can't redeploy on push. Use "My GitHub repos" for that.</p>
    {/if}

    <div class="row" style="margin-top: 1rem">
        <label class="field">
            <span>Name</span>
            <input bind:value={name} placeholder="my-bot" maxlength="40" required />
        </label>
        <label class="field">
            <span>Branch (optional)</span>
            <input bind:value={ref} placeholder={picked?.repo.default_branch ?? "main"} />
        </label>
        <button class="btn" disabled={creating || !ready}>
            <Rocket size={16} /> {creating ? "Starting…" : "Create and deploy"}
        </button>
    </div>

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
        <p class="note">Or the same thing as <code>kiln.toml</code>:</p>
        <pre class="code">[kiln]
port = 3000
memory = "512m"
cpu = 0.5

[kiln.env]
NODE_ENV = "production"</pre>
        <p class="note">
            To skip building, use <code>image</code> instead of a Dockerfile. Secrets go in the app's Environment
            settings, not in this file.
        </p>
    </details>
</form>

{#if apps === null}
    <p class="empty">Loading…</p>
{:else if apps.length === 0}
    <p class="empty">No apps yet. Create your first one above.</p>
{:else}
    <div class="grid-cards">
        {#each apps as a (a.id)}
            <a class="panel card" href={`/dashboard/apps/${a.id}`}>
                <div class="top">
                    <h2>{a.name}</h2>
                    <span class="badge {badge(a.status)}">{a.status}</span>
                </div>
                <p class="note">
                    {#if a.private}<Lock size={12} />{/if}
                    {a.repo_url.replace("https://github.com/", "")}{a.repo_ref ? ` @ ${a.repo_ref}` : ""}
                </p>
                <p class="note">
                    created {fmtDate(a.created_at)}{a.auto_deploy ? " · auto-deploys on push" : ""}
                    {#if a.needs_github} · needs GitHub reconnected{/if}
                </p>
            </a>
        {/each}
    </div>
{/if}

<style>
    .note-ok {
        border-color: rgba(143, 214, 148, 0.45);
        color: #8fd694;
    }

    .tabs {
        margin-bottom: 1rem;
    }

    .help {
        margin-top: 1rem;
        color: var(--muted);
        font-size: 0.9rem;
    }

    .help summary {
        cursor: pointer;
    }

    .card {
        display: block;
        margin: 0;
        text-decoration: none;
        transition: border-color 0.2s, transform 0.2s;
    }

    .card:hover {
        border-color: var(--accent);
        transform: translateY(-3px);
    }

    .top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
    }

    .top h2 {
        margin: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .card p {
        margin: 0.5rem 0 0;
    }
</style>
