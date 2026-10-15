<script lang="ts">
    import { onMount } from "svelte";
    import { goto } from "$app/navigation";
    import { api, errMsg, fmtDate, type Db } from "../../../../lib/api";

    const LIMIT = 25;

    let dbs = $state<Db[]>([]);
    let hasMore = $state(false);
    let loaded = $state(false);
    let loading = $state(false);
    let error = $state("");

    async function load() {
        loading = true;
        try {
            const r = await api<{ databases: Db[]; hasMore: boolean }>(
                `/admin/databases?limit=${LIMIT}&offset=${dbs.length}`,
            );
            dbs = [...dbs, ...r.databases];
            hasMore = r.hasMore;
        } catch (e) {
            error = errMsg(e);
        } finally {
            loading = false;
            loaded = true;
        }
    }

    onMount(load);
</script>

<div class="page-head">
    <div>
        <h1>All databases</h1>
        <p class="sub">Every database on the platform.</p>
    </div>
</div>

{#if error}<div class="alert">{error}</div>{/if}

{#if !loaded}
    <p class="empty">Loading…</p>
{:else if dbs.length === 0}
    <p class="empty">No databases yet.</p>
{:else}
    <section class="panel">
        <div class="table-scroll" style="margin-top: 0">
            <table>
                <thead>
                    <tr>
                        <th>Name</th>
                        <th>Owner</th>
                        <th>Type</th>
                        <th>Status</th>
                        <th>Port</th>
                        <th>Created</th>
                    </tr>
                </thead>
                <tbody>
                    {#each dbs as d (d.id)}
                        <tr class="link" onclick={() => goto(`/dashboard/admin/databases/${d.id}`)}>
                            <td><strong>{d.name}</strong> <span class="note">{d.id}</span></td>
                            <td>
                                <a
                                    class="owner"
                                    href={`/dashboard/admin/users/${d.user_id}`}
                                    onclick={(e) => e.stopPropagation()}
                                >
                                    @{d.owner}
                                </a>
                            </td>
                            <td>{d.type}</td>
                            <td><span class="badge {d.status}">{d.status}</span></td>
                            <td>{d.port}</td>
                            <td>{fmtDate(d.created_at)}</td>
                        </tr>
                    {/each}
                </tbody>
            </table>
        </div>

        {#if hasMore}
            <div class="row" style="justify-content: center; margin-top: 1rem">
                <button class="btn ghost" disabled={loading} onclick={load}>
                    {loading ? "Loading…" : "Load more"}
                </button>
            </div>
        {/if}
    </section>
{/if}

<style>
    .owner {
        color: var(--accent);
    }
</style>