<script lang="ts">
    import { onMount } from "svelte";
    import { goto } from "$app/navigation";
    import { Search } from "lucide-svelte";
    import { api, errMsg, fmtDate, type AdminUser } from "../../../lib/api";

    type Stats = { users: number; databases: number; running_databases: number; images: number };

    const LIMIT = 25;

    let stats = $state<Stats | null>(null);
    let users = $state<AdminUser[]>([]);
    let hasMore = $state(false);
    let loaded = $state(false);
    let loading = $state(false);
    let error = $state("");
    let query = $state("");
    let timer: ReturnType<typeof setTimeout>;

    async function load(reset: boolean) {
        loading = true;
        try {
            const offset = reset ? 0 : users.length;
            const r = await api<{ users: AdminUser[]; hasMore: boolean }>(
                `/admin/users?q=${encodeURIComponent(query.trim())}&limit=${LIMIT}&offset=${offset}`,
            );
            users = reset ? r.users : [...users, ...r.users];
            hasMore = r.hasMore;
        } catch (e) {
            error = errMsg(e);
        } finally {
            loading = false;
            loaded = true;
        }
    }

    onMount(async () => {
        load(true);
        try {
            stats = (await api<{ stats: Stats }>("/admin/stats")).stats;
        } catch (e) {
            error = errMsg(e);
        }
    });

    function onInput() {
        clearTimeout(timer);
        timer = setTimeout(() => load(true), 300);
    }
</script>

<div class="page-head">
    <div>
        <h1>Admin</h1>
        <p class="sub">Everyone on Kiln.</p>
    </div>
</div>

{#if error}<div class="alert">{error}</div>{/if}

<div class="grid-cards stats">
    <div class="panel stat">
        <h2>Users</h2>
        <strong>{stats?.users ?? "…"}</strong>
    </div>
    <div class="panel stat">
        <h2>Databases</h2>
        <strong>{stats?.databases ?? "…"}</strong>
        <p>{stats ? `${stats.running_databases} running` : ""}</p>
    </div>
    <div class="panel stat">
        <h2>CDN images</h2>
        <strong>{stats?.images ?? "…"}</strong>
    </div>
</div>

<section class="panel">
    <h2>Users</h2>
    <label class="search">
        <Search size={16} />
        <input placeholder="Search by username or user id" bind:value={query} oninput={onInput} />
    </label>

    {#if !loaded}
        <p class="empty">Loading…</p>
    {:else if users.length === 0}
        <p class="empty">No users found.</p>
    {:else}
        <div class="table-scroll">
            <table>
                <thead>
                    <tr>
                        <th>User</th>
                        <th>ID</th>
                        <th>Role</th>
                        <th>Databases</th>
                        <th>Images</th>
                        <th>Joined</th>
                    </tr>
                </thead>
                <tbody>
                    {#each users as u (u.id)}
                        <tr class="link" onclick={() => goto(`/dashboard/admin/users/${u.id}`)}>
                            <td>
                                <span class="who">
                                    {#if u.avatar_url}<img src={u.avatar_url} alt="" />{/if}
                                    {u.username}
                                </span>
                            </td>
                            <td>{u.id}</td>
                            <td>{#if u.role}<span class="badge {u.role}">{u.role}</span>{:else}<span class="note">none</span>{/if}</td>
                            <td>{u.database_count}</td>
                            <td>{u.image_count}</td>
                            <td>{fmtDate(u.created_at)}</td>
                        </tr>
                    {/each}
                </tbody>
            </table>
        </div>

        {#if hasMore}
            <div class="row" style="justify-content: center; margin-top: 1rem">
                <button class="btn ghost" disabled={loading} onclick={() => load(false)}>
                    {loading ? "Loading…" : "Load more"}
                </button>
            </div>
        {/if}
    {/if}
</section>

<style>
    .stats {
        margin-bottom: 1.25rem;
    }

    .stat {
        margin: 0;
    }

    .stat h2 {
        margin-bottom: 0.4rem;
    }

    .stat strong {
        display: block;
        font-family: var(--font-display);
        font-size: 3rem;
        font-weight: 400;
        line-height: 1;
        color: var(--accent);
    }

    .stat p {
        margin: 0.4rem 0 0;
    }

    .search {
        position: relative;
        display: block;
    }

    .search :global(svg) {
        position: absolute;
        top: 50%;
        left: 0.8rem;
        transform: translateY(-50%);
        color: var(--muted);
    }

    .search input {
        padding-left: 2.3rem;
    }

    .who {
        display: inline-flex;
        align-items: center;
        gap: 0.6rem;
        font-weight: 600;
    }

    .who img {
        width: 26px;
        height: 26px;
        border-radius: 50%;
    }
</style>