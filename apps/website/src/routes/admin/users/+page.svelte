<script lang="ts">
    import { untrack } from "svelte";
    import { ArrowUpRight, Ban, Check, Clock, Database, FlaskConical, HardDrive, User } from "lucide-svelte";
    import { api, errMsg, fmtDate } from "#lib/api.ts";
    import { adminLayout } from "#lib/adminLayout.svelte.ts";
    import { changeRole, type RoleValue } from "#lib/admin/roles.ts";
    import { auth } from "#lib/auth.svelte.ts";
    import AdminCard from "#lib/components/admin/AdminCard.svelte";
    import AdminToolbar from "#lib/components/admin/AdminToolbar.svelte";
    import IconButton from "#lib/components/admin/IconButton.svelte";
    import LoadMore from "#lib/components/admin/LoadMore.svelte";
    import PageHead from "#lib/components/admin/PageHead.svelte";
    import RoleBadge from "#lib/components/RoleBadge.svelte";

    type U = {
        id: string;
        username: string;
        avatar_url: string | null;
        role: string | null;
        created_at: string;
        database_count: number;
        image_count: number;
    };

    let q = $state("");
    let users = $state<U[]>([]);
    let more = $state(false);
    let loading = $state(true);
    let error = $state("");
    let seq = 0;

    async function load(reset: boolean) {
        const mine = ++seq;
        loading = true;
        try {
            const params = new URLSearchParams({ q, limit: "24", offset: String(reset ? 0 : users.length) });
            const r = await api<{ users: U[]; hasMore: boolean }>(`/admin/users?${params}`);
            if (mine !== seq) return;
            users = reset ? r.users : [...users, ...r.users];
            more = r.hasMore;
            error = "";
        } catch (e) {
            if (mine === seq) error = errMsg(e);
        } finally {
            if (mine === seq) loading = false;
        }
    }

    $effect(() => {
        const text = q;
        const timer = setTimeout(() => untrack(() => void load(true)), text ? 250 : 0);
        return () => clearTimeout(timer);
    });

    async function setRole(u: U, next: RoleValue) {
        try {
            if (await changeRole(u.id, u.username, u.role, next)) u.role = next;
        } catch (e) {
            error = errMsg(e);
        }
    }

    const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
    const canEdit = (u: U) => u.role !== "admin" && u.username !== auth.user?.login;
</script>

<PageHead title="Users" subtitle="Everyone who has logged in to Kiln." />

<AdminToolbar bind:search={q} placeholder="Search by username or id" />

{#if error}<div class="alert">{error}</div>{/if}

<div class="items" class:list={adminLayout.value === "list"}>
    {#each users as u (u.id)}
        <AdminCard layout={adminLayout.value}>
            {#snippet buttons()}
                <IconButton title="Open" icon={ArrowUpRight} href={`/admin/users/${u.id}`} />
                {#if canEdit(u)}
                    {#if u.role === "banned"}
                        <IconButton title="Unban" tone="green" icon={Check} onclick={() => setRole(u, null)} />
                    {:else}
                        <IconButton
                            title={u.role === "beta" ? "Remove beta" : "Make beta"}
                            tone="blue"
                            icon={FlaskConical}
                            onclick={() => setRole(u, u.role === "beta" ? null : "beta")}
                        />
                        <IconButton title="Ban" tone="red" icon={Ban} onclick={() => setRole(u, "banned")} />
                    {/if}
                {/if}
            {/snippet}

            {#snippet preview()}
                <a href={`/admin/users/${u.id}`} aria-label={u.username}>
                    {#if u.avatar_url}<img src={u.avatar_url} alt="" />{:else}<span class="ph">{u.username[0]?.toUpperCase()}</span>{/if}
                </a>
            {/snippet}

            <a class="field name" href={`/admin/users/${u.id}`}><User size={15} /> {u.username}</a>
            <span class="field end"><RoleBadge role={u.role} /></span>

            <span class="field"><Database size={15} /> {plural(u.database_count, "database")}</span>
            <span class="field end"><HardDrive size={15} /> {plural(u.image_count, "file")}</span>

            <span class="field muted"><Clock size={15} /> joined {fmtDate(u.created_at)}</span>
        </AdminCard>
    {/each}
</div>

{#if !loading && users.length === 0}<p class="muted">No one matches that.</p>{/if}

<LoadMore onmore={() => load(false)} {loading} done={!more} />

<style>
    .items {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(26rem, 1fr));
        gap: 1rem;
    }

    .items.list {
        grid-template-columns: 1fr;
        gap: 0.6rem;
    }

    .ph {
        display: grid;
        place-items: center;
        width: 100%;
        height: 100%;
        background: var(--accent);
        color: var(--ink);
        font-size: 2rem;
        font-weight: 700;
    }

    .muted {
        color: var(--muted);
    }

    @media (max-width: 560px) {
        .items {
            grid-template-columns: 1fr;
        }
    }
</style>
