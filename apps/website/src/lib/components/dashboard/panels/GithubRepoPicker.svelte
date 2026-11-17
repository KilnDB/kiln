<script lang="ts">
    import { onMount } from "svelte";
    import { Lock, Plug, RefreshCw, Search } from "lucide-svelte";
    import Select from "#lib/components/Select.svelte";
    import { ApiError, api, errMsg, fmtDate, type GithubRepo, type GithubStatus } from "#lib/api.ts";

    let {
        onpick,
    }: { onpick: (pick: { installationId: string; repo: GithubRepo } | null) => void } = $props();

    let status = $state<GithubStatus | null>(null);
    let installationId = $state("");
    let repos = $state<GithubRepo[]>([]);
    let loading = $state(false);
    let needsReconnect = $state(false);
    let error = $state("");
    let query = $state("");
    let picked = $state<number | null>(null);

    let options = $derived(
        (status?.installations ?? []).map((i) => ({
            value: i.id,
            label: `${i.account}${i.type === "Organization" ? " (org)" : ""}`,
        })),
    );

    let shown = $derived(
        repos.filter((r) => !query.trim() || r.full_name.toLowerCase().includes(query.trim().toLowerCase())),
    );

    onMount(async () => {
        try {
            status = await api<GithubStatus>("/github");
            if (status.installations?.length) installationId = status.installations[0]!.id;
        } catch (e) {
            error = errMsg(e);
        }
    });

    async function load(id: string) {
        loading = true;
        error = "";
        needsReconnect = false;
        repos = [];
        picked = null;
        onpick(null);
        try {
            repos = (await api<{ repos: GithubRepo[] }>(`/github/repos?installation=${id}`)).repos;
        } catch (e) {
            if (e instanceof ApiError && e.status === 409) needsReconnect = true;
            else error = errMsg(e);
        } finally {
            loading = false;
        }
    }

    $effect(() => {
        if (installationId) load(installationId);
    });

    function choose(repo: GithubRepo) {
        picked = repo.id;
        onpick({ installationId, repo });
    }
</script>

{#if !status}
    {#if error}<div class="alert">{error}</div>{:else}<p class="note">Loading…</p>{/if}
{:else if !status.enabled}
    <p class="note">GitHub isn't set up on this server.</p>
{:else if !status.installations?.length}
    <p class="note">
        Install the Kiln GitHub App on your account or organization, and choose which repos it can see. Private repos
        work, and Kiln only gets read access to the ones you pick.
    </p>
    <a class="btn" href={status.installUrl}><Plug size={16} /> Connect GitHub</a>
{:else}
    {#if error}<div class="alert">{error}</div>{/if}

    {#if needsReconnect}
        <div class="alert">
            Your GitHub connection expired. <a href={status.connectUrl}>Reconnect</a> (it takes one click).
        </div>
    {/if}

    <div class="row top">
        {#if options.length > 1}
            <Select {options} bind:value={installationId} label="GitHub account" />
        {/if}
        <label class="search">
            <Search size={15} />
            <input placeholder="Search repos" bind:value={query} />
        </label>
    </div>

    <div class="list">
        {#if loading}
            <p class="note pad">Loading repos…</p>
        {:else if shown.length === 0 && !needsReconnect}
            <p class="note pad">No repos found. Add some in GitHub with "Change repos" below.</p>
        {/if}

        {#each shown as r (r.id)}
            <button type="button" class="repo" class:on={picked === r.id} onclick={() => choose(r)}>
                <span class="name">
                    {#if r.private}<Lock size={13} />{/if}
                    {r.full_name}
                </span>
                <span class="meta">{r.pushed_at ? `pushed ${fmtDate(r.pushed_at)}` : ""}</span>
            </button>
        {/each}
    </div>

    <p class="note links">
        <a href={status.installUrl}>Change repos or add an account</a>
        ·
        <a href={status.connectUrl}><RefreshCw size={12} /> Reconnect</a>
    </p>
{/if}

<style>
    .top {
        margin-bottom: 0.75rem;
    }

    .search {
        position: relative;
        flex: 1 1 220px;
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

    .links a {
        color: var(--accent);
    }
</style>