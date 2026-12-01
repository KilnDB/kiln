<script lang="ts">
    import { onMount } from "svelte";
    import { ArrowUpRight, Clock, Hash, Pause, Play, RotateCw, User } from "lucide-svelte";
    import { api, errMsg, fmtDate, type Db } from "#lib/api.ts";
    import { adminLayout } from "#lib/adminLayout.svelte.ts";
    import AdminCard from "#lib/components/admin/AdminCard.svelte";
    import AdminToolbar from "#lib/components/admin/AdminToolbar.svelte";
    import IconButton from "#lib/components/admin/IconButton.svelte";
    import LoadMore from "#lib/components/admin/LoadMore.svelte";
    import PageHead from "#lib/components/admin/PageHead.svelte";
    import DbLogo from "#lib/components/logos/DbLogo.svelte";

    type AdminDb = Db & { owner?: string; user_id?: string };

    let dbs = $state<AdminDb[]>([]);
    let more = $state(false);
    let loading = $state(true);
    let error = $state("");
    let q = $state("");

    async function load(reset: boolean) {
        loading = true;
        try {
            const r = await api<{ databases: AdminDb[]; hasMore: boolean }>(
                `/admin/databases?limit=30&offset=${reset ? 0 : dbs.length}`,
            );
            dbs = reset ? r.databases : [...dbs, ...r.databases];
            more = r.hasMore;
            error = "";
        } catch (e) {
            error = errMsg(e);
        } finally {
            loading = false;
        }
    }

    onMount(() => load(true));

    let shown = $derived(
        dbs.filter((d) => {
            const text = q.trim().toLowerCase();
            return !text || `${d.name} ${d.id} ${d.type} ${d.owner ?? ""}`.toLowerCase().includes(text);
        }),
    );

    async function act(d: AdminDb, action: "start" | "pause" | "restart") {
        try {
            const r = await api<{ database?: { status?: string } }>(`/admin/databases/${d.id}/${action}`, {
                method: "POST",
            });
            d.status = (r.database?.status as AdminDb["status"]) ?? (action === "pause" ? "paused" : "running");
        } catch (e) {
            error = errMsg(e);
        }
    }
</script>

<PageHead title="Databases" subtitle="Every database on the platform, whoever owns it." />

<AdminToolbar bind:search={q} placeholder="Filter by name, type or owner" />

{#if error}<div class="alert">{error}</div>{/if}

<div class="items" class:list={adminLayout.value === "list"}>
    {#each shown as d (d.id)}
        <AdminCard layout={adminLayout.value}>
            {#snippet buttons()}
                <IconButton title="Manage" icon={ArrowUpRight} href={`/admin/databases/${d.id}`} />
                {#if d.status === "running"}
                    <IconButton title="Pause" tone="orange" icon={Pause} onclick={() => act(d, "pause")} />
                {:else}
                    <IconButton title="Start" tone="green" icon={Play} onclick={() => act(d, "start")} />
                {/if}
                <IconButton title="Restart" tone="blue" icon={RotateCw} onclick={() => act(d, "restart")} />
            {/snippet}

            {#snippet preview()}
                <a href={`/admin/databases/${d.id}`} aria-label={d.name}><DbLogo type={d.type} size={40} /></a>
            {/snippet}

            <a class="field name" href={`/admin/databases/${d.id}`}>{d.name}</a>
            <span class="field end"><span class="badge {d.status}">{d.status}</span></span>

            <span class="field"><Hash size={15} /> {d.id} · {d.type} · port {d.port}</span>
            <span class="field end"></span>

            <span class="field"><User size={15} /> {d.owner ? `@${d.owner}` : "unknown owner"}</span>
            <span class="field end"><Clock size={15} /> {fmtDate(d.created_at)}</span>
        </AdminCard>
    {/each}
</div>

{#if !loading && shown.length === 0}<p class="muted">Nothing matches.</p>{/if}

<LoadMore onmore={() => load(false)} {loading} done={!more} />

<style>
    .items {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(28rem, 1fr));
        gap: 1rem;
    }

    .items.list {
        grid-template-columns: 1fr;
        gap: 0.6rem;
    }

    .muted {
        color: var(--muted);
    }

    @media (max-width: 600px) {
        .items {
            grid-template-columns: 1fr;
        }
    }
</style>
