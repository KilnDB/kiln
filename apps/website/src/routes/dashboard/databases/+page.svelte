<script lang="ts">
    import { onMount } from "svelte";
    import { goto } from "$app/navigation";
    import { Plus } from "lucide-svelte";
    import Select from "#lib/components/Select.svelte";
    import { api, errMsg, fmtDate, type Db, type DbType } from "#lib/api.js";

    const TYPES: { value: DbType; label: string }[] = [
        { value: "postgres", label: "PostgreSQL" },
        { value: "redis", label: "Redis" },
        { value: "mongo", label: "MongoDB" },
        { value: "sqlite", label: "SQLite" },
        { value: "mysql", label: "MySQL" },
        { value: "clickhouse", label: "ClickHouse" },
    ];

    let dbs = $state<Db[] | null>(null);
    let error = $state("");
    let name = $state("");
    let type = $state<DbType>("postgres");
    let creating = $state(false);

    onMount(async () => {
        try {
            dbs = (await api<{ databases: Db[] }>("/db")).databases;
        } catch (e) {
            error = errMsg(e);
            dbs = [];
        }
    });

    async function create(e: SubmitEvent) {
        e.preventDefault();
        creating = true;
        error = "";
        try {
            const { database } = await api<{ database: Db }>("/db/create", {
                method: "POST",
                json: { name, type },
            });
            await goto(`/dashboard/databases/${database.id}`);
        } catch (err) {
            error = errMsg(err);
        } finally {
            creating = false;
        }
    }
</script>

<div class="page-head">
    <div>
        <h1>Databases</h1>
        <p class="sub">Each one runs in its own container.</p>
    </div>
</div>

{#if error}<div class="alert">{error}</div>{/if}

<form class="panel create" onsubmit={create}>
    <h2>New database</h2>
    <div class="row">
        <input placeholder="my-app-db" bind:value={name} maxlength="40" required />
        <Select options={TYPES} bind:value={type} label="Database type" />
        <button class="btn" disabled={creating || !name.trim()}>
            <Plus size={18} />
            {creating ? "Starting…" : "Create"}
        </button>
    </div>
    {#if type === "sqlite"}
        <p class="note" style="margin-top: 0.75rem">
            SQLite (libSQL) is only reachable locally for now, use the query console on its page.
        </p>
    {/if}
    {#if type === "mysql" || type === "clickhouse"}
        <p class="note" style="margin-top: 0.75rem">
            First start takes up to a minute, and this type uses more memory than the others.
        </p>
    {/if}
</form>

{#if dbs === null}
    <p class="empty">Loading…</p>
{:else if dbs.length === 0}
    <p class="empty">No databases yet. Create your first one above.</p>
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
    .create input {
        flex: 1 1 200px;
        width: auto;
    }

    .db {
        display: block;
        margin: 0;
        text-decoration: none;
        transition: border-color 0.2s, transform 0.2s;
    }

    .db:hover {
        border-color: var(--accent);
        /* transform: translateY(-3px); */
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
</style>