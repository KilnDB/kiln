<script lang="ts">
    import { onMount } from "svelte";
    import { Lock, Plug, RefreshCw, Search } from "lucide-svelte";
    import { ApiError, api, errMsg, fmtDate, type CodebergRepo, type CodebergStatus } from "#lib/api.ts";

    let { onpick }: { onpick: (pick: CodebergRepo | null) => void } = $props();

    let status = $state<CodebergStatus | null>(null);
    let repos = $state<CodebergRepo[]>([]);
    let loading = $state(false);
    let needsReconnect = $state(false);
    let error = $state("");
    let query = $state("");
    let picked = $state<number | null>(null);

    let shown = $derived(
        repos.filter((r) => !query.trim() || r.full_name.toLowerCase().includes(query.trim().toLowerCase())),
    );

    async function load() {
        loading = true;
        error = "";
        needsReconnect = false;
        repos = [];
        picked = null;
        onpick(null);
        try {
            repos = (await api<{ repos: CodebergRepo[] }>("/codeberg/repos")).repos;
        } catch (e) {
            if (e instanceof ApiError && e.status === 409) needsReconnect = true;
            else error = errMsg(e);
        } finally {
            loading = false;
        }
    }

    onMount(async () => {
        try {
            status = await api<CodebergStatus>("/codeberg");
            if (status.enabled && status.connected) await load();
        } catch (e) {
            error = errMsg(e);
        }
    });

    function choose(repo: CodebergRepo) {
        picked = repo.id;
        onpick(repo);
    }
</script>

{#if !status}
    {#if error}<div class="alert">{error}</div>{:else}<p class="note">Loading…</p>{/if}
{:else if !status.enabled}
    <p class="note">Codeberg isn't set up on this server.</p>
{:else if !status.connected}
    <p class="note">
        Connect Codeberg to pick from your repositories, private ones included. Kiln asks for read access, only to list
        them and to clone the one you choose.
    </p>
    <a class="btn" href={status.connectUrl}><Plug size={16} /> Connect Codeberg</a>
{:else}
    {#if error}<div class="alert">{error}</div>{/if}

    {#if needsReconnect}
        <div class="alert">
            Your Codeberg connection expired. <a href={status.connectUrl}>Reconnect</a> (it takes one click).
        </div>
    {/if}

    <label class="search">
        <Search size={15} />
        <input placeholder="Search repos" bind:value={query} />
    </label>

    <div class="list">
        {#if loading}
            <p class="note pad">Loading repos…</p>
        {:else if shown.length === 0 && !needsReconnect}
            <p class="note pad">No repos found on Codeberg{status.account ? ` for ${status.account}` : ""}.</p>
        {/if}

        {#each shown as r (r.id)}
            <button type="button" class="repo" class:on={picked === r.id} onclick={() => choose(r)}>
                <span class="name">
                    {#if r.private}<Lock size={13} />{/if}
                    {r.full_name}
                </span>
                <span class="meta">{r.pushed_at ? `updated ${fmtDate(r.pushed_at)}` : ""}</span>
            </button>
        {/each}
    </div>

    <p class="note links">
        <button type="button" class="link" onclick={load}><RefreshCw size={12} /> Refresh</button>
        ·
        <a href={status.connectUrl}>Reconnect</a>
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
        width: 100%;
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
        border: 0;
        border-bottom: 1px solid var(--line);
        background: transparent;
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
        overflow: hidden;
        font-weight: 600;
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
    .link {
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;
        border: 0;
        background: none;
        color: var(--accent);
        font: inherit;
        cursor: pointer;
    }
</style>
