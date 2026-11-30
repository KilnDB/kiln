<script lang="ts">
    import { onMount } from "svelte";
    import { Plus } from "lucide-svelte";
    import { api, errMsg, fmtDate, type Db } from "#lib/api.ts";
    import Railway from "#lib/components/logos/Railway.svelte";

    let dbs = $state<Db[] | null>(null);
    let error = $state("");

    onMount(async () => {
        try {
            dbs = (await api<{ databases: Db[] }>("/db")).databases;
        } catch (e) {
            error = errMsg(e);
            dbs = [];
        }
    });
</script>

<div class="page-head head">
    <div class="btns">
        <a class="btn ghost" href="/dashboard/databases/migrate"><Railway size={16} /> Migrate from Railway</a>
        <a class="btn" href="/dashboard/databases/new"><Plus size={18} /> Create Database</a>
    </div>
</div>

{#if error}<div class="alert">{error}</div>{/if}

{#if dbs === null}
    <p class="empty">Loading…</p>
{:else if dbs.length === 0}
    <div class="panel first">
        <h2>No databases yet</h2>
        <p class="note">Pick a type, give it a name, and it's running in a few seconds.</p>
        <a class="btn" href="/dashboard/databases/new"><Plus size={18} /> Create your first database</a>
    </div>
{:else}
    <div class="grid-cards">
        {#each dbs as d (d.id)}
            <a class="panel db" href={`/dashboard/databases/${d.id}`}>
                <div class="top">
                    <h2>{d.name}</h2>
                    <span class="badge {d.status}">{d.status}</span>
                </div>
                <p>{d.type} · port {d.port}</p>
                <p class="note">{d.id} · created {fmtDate(d.created_at)}</p>
                {#if d.role && d.role !== "owner"}
                    <p class="note">Shared by @{d.owner} · {d.role}</p>
                {/if}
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

    .db {
        display: block;
        margin: 0;
        text-decoration: none;
        transition: border-color 0.2s, transform 0.2s;
    }

    .db:hover {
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

    .db p {
        margin: 0.5rem 0 0;
    }

    .btns {
        display: flex;
        flex-wrap: wrap;
        gap: 0.6rem;
    }
</style>