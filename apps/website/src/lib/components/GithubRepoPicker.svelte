<script lang="ts">
    import { onMount } from "svelte";
    import { Lock, Plug, RefreshCw, Search, Unplug } from "lucide-svelte";
    import { confirmDialog } from "../../lib/confirm.svelte";
    import { ApiError, api, errMsg, fmtDate, type GithubRepo, type GithubStatus } from "../../lib/api";

    let { onpick }: { onpick: (repo: GithubRepo | null) => void } = $props();

    let status = $state<GithubStatus | null>(null);
    let repos = $state<GithubRepo[]>([]);
    let loading = $state(false);
    let needsReconnect = $state(false);
    let error = $state("");
    let query = $state("");
    let picked = $state<GithubRepo | null>(null);

    let shown = $derived(
        repos.filter((r) => !query.trim() || r.full_name.toLowerCase().includes(query.trim().toLowerCase())),
    );

    onMount(async () => {
        try {
            status = await api<GithubStatus>("/github");
            if (status.enabled && status.connected) await load();
        } catch (e) {
            error = errMsg(e);
        }
    });

    async function load() {
        loading = true;
        error = "";
        needsReconnect = false;
        try {
            repos = (await api<{ repos: GithubRepo[] }>("/github/repos")).repos;
        } catch (e) {
            if (e instanceof ApiError && e.status === 409) needsReconnect = true;
            else error = errMsg(e);
        } finally {
            loading = false;
        }
    }

    function choose(repo: GithubRepo) {
        picked = repo;
        onpick(repo);
    }

    async function disconnect() {
        const ok = await confirmDialog({
            title: "Disconnect GitHub?",
            message:
                "Kiln stops being able to read your repos, the token is revoked on GitHub, and auto-deploy turns off for your apps. Running apps keep running.",
            confirmLabel: "Disconnect",
            danger: true,
        });
        if (!ok) return;

        try {
            await api("/github", { method: "DELETE" });
            status = { ...status!, connected: false };
            repos = [];
            picked = null;
            onpick(null);
        } catch (e) {
            error = errMsg(e);
        }
    }
</script>

{#if !status}
    {#if error}<div class="alert">{error}</div>{:else}<p class="note">Loading…</p>{/if}
{:else if !status.enabled}
    <p class="note">GitHub isn't set up on this server.</p>
{:else if !status.connected}
    <p class="note">
        Connect your GitHub account so Kiln can list your repos, including private ones, clone the one you pick as you,
        and redeploy it when you push. GitHub will ask you to allow access to your repositories. You can disconnect at
        any time.
    </p>
    <a class="btn" href={status.connectUrl}><Plug size={16} /> Connect GitHub</a>
{:else}
    {#if error}<div class="alert">{error}</div>{/if}

    {#if needsReconnect}
        <div class="alert">
            Your GitHub connection needs refreshing. <a href={status.connectUrl}>Reconnect</a> (one click).
        </div>
    {/if}

    <label class="search">
        <Search size={15} />
        <input placeholder="Search your repos" bind:value={query} />
    </label>

    <div class="list">
        {#if loading}
            <p class="note pad">Loading repos…</p>
        {:else if shown.length === 0 && !needsReconnect}
            <p class="note pad">No repos found.</p>
        {/if}

        {#each shown as r (r.id)}
            <button type="button" class="repo" class:on={picked?.id === r.id} onclick={() => choose(r)}>
                <span class="name">
                    {#if r.private}<Lock size={13} />{/if}
                    {r.full_name}
                </span>
                <span class="meta">{r.pushed_at ? `pushed ${fmtDate(r.pushed_at)}` : ""}</span>
            </button>
        {/each}
    </div>

    {#if picked && !picked.admin}
        <p class="note">
            You're not an admin of this repo, so Kiln can't add the push webhook. It will deploy, but not automatically
            on push.
        </p>
    {/if}

    <p class="note links">
        <a href={status.manageUrl} target="_blank" rel="noreferrer">Organization repos missing? Approve Kiln on GitHub</a>
        ·
        <a href={status.connectUrl}><RefreshCw size={12} /> Reconnect</a>
        ·
        <button type="button" class="linklike" onclick={disconnect}><Unplug size={12} /> Disconnect</button>
    </p>
{/if}

<style>
    .search {
        position: relative;
        display: block;
        margin-bottom: 0.75rem;
    }

    .search :global(svg) {
        position: absolute;
        top: 50%;
        left: 0.8rem;
        transform: translateY(-50%);
        color: var(--muted);
    }

    .search input {
        padding-left: 2.2rem;
    }

    .list {
        max-height: 280px;
        overflow-y: auto;
        border: 2px solid var(--line);
        border-radius: 14px;
    }

    .pad {
        padding: 1rem;
        margin: 0;
    }

    .repo {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        width: 100%;
        padding: 0.6rem 0.9rem;
        background: transparent;
        border: 0;
        border-bottom: 1px solid var(--line);
        color: var(--fg);
        font: inherit;
        text-align: left;
        cursor: pointer;
    }

    .repo:last-child {
        border-bottom: 0;
    }

    .repo:hover {
        background: var(--card);
    }

    .repo.on {
        background: rgba(240, 198, 133, 0.14);
        box-shadow: inset 3px 0 0 var(--accent);
    }

    .name {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        font-weight: 600;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .meta {
        flex: none;
        color: var(--muted);
        font-size: 0.82rem;
    }

    .links {
        margin: 0.75rem 0 0;
    }

    .links a,
    .linklike {
        color: var(--accent);
    }

    .linklike {
        padding: 0;
        background: none;
        border: 0;
        font: inherit;
        cursor: pointer;
    }
</style>