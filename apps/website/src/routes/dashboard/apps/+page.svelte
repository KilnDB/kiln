<script lang="ts">
    import { onMount } from "svelte";
    import { Lock, Plus } from "lucide-svelte";
    import { api, errMsg, fmtDate, type App } from "#lib/api.ts";

    let apps = $state<App[] | null>(null);
    let error = $state("");

    onMount(async () => {
        try {
            apps = (await api<{ apps: App[] }>("/apps")).apps;
        } catch (e) {
            error = errMsg(e);
            apps = [];
        }
    });

    const badge = (s: string) => (s === "failed" ? "banned" : s);
</script>

<div class="page-head head">
    <div>
        <h1>Apps</h1>
        <p class="sub">Run a container from a GitHub repo, and redeploy it on every push.</p>
    </div>
    <a class="btn" href="/dashboard/apps/new"><Plus size={18} /> Create App</a>
</div>

{#if error}<div class="alert">{error}</div>{/if}

{#if apps === null}
    <p class="empty">Loading…</p>
{:else if apps.length === 0}
    <div class="panel first">
        <h2>No apps yet</h2>
        <p class="note">Pick a repository and Kiln builds and runs it for you.</p>
        <a class="btn" href="/dashboard/apps/new"><Plus size={18} /> Create your first app</a>
    </div>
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
    .head {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        justify-content: space-between;
        gap: 1rem;
    }

    .first {
        display: grid;
        justify-items: start;
        gap: 0.75rem;
    }

    .first h2,
    .first p {
        margin: 0;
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
