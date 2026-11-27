<script lang="ts">
    import { onMount } from "svelte";
    import { ArrowRight, Database, FlaskConical, Gauge, HardDrive, Play, Users } from "lucide-svelte";
    import { api, errMsg, fmtDate } from "#lib/api.ts";
    import { auth } from "#lib/auth.svelte.ts";
    import PageHead from "#lib/components/admin/PageHead.svelte";
    import StatCard from "#lib/components/admin/StatCard.svelte";
    import RoleBadge from "#lib/components/RoleBadge.svelte";

    type Stats = { users: number; databases: number; running_databases: number; images: number };
    type User = {
        id: string;
        username: string;
        avatar_url: string | null;
        role: string | null;
        created_at: string;
        database_count: number;
    };

    let stats = $state<Stats | null>(null);
    let newest = $state<User[]>([]);
    let error = $state("");

    onMount(async () => {
        try {
            const [s, u] = await Promise.all([
                api<{ stats: Stats }>("/admin/stats"),
                api<{ users: User[] }>("/admin/users?limit=6"),
            ]);
            stats = s.stats;
            newest = u.users;
        } catch (e) {
            error = errMsg(e);
        }
    });

    const LINKS = [
        { href: "/admin/users", label: "Users", blurb: "Find people, change roles, set limits", icon: Users },
        { href: "/admin/databases", label: "Databases", blurb: "Every database on the platform", icon: Database },
        { href: "/admin/beta", label: "Beta invites", blurb: "Make a link for someone's email", icon: FlaskConical },
        { href: "/admin/limits", label: "Limits", blurb: "What each plan can have", icon: Gauge },
    ];
</script>

<PageHead title="Overview" subtitle="Welcome back, {auth.user?.login}. Here's how Kiln is doing." />

{#if error}<div class="alert">{error}</div>{/if}

<div class="stats">
    <StatCard label="Users" value={stats?.users ?? null} icon={Users} hint="signed up" />
    <StatCard label="Databases" value={stats?.databases ?? null} icon={Database} hint="created in total" />
    <StatCard
        label="Running now"
        value={stats?.running_databases ?? null}
        icon={Play}
        hint={stats ? `of ${stats.databases} databases` : ""}
        ring={stats ? { value: stats.running_databases, max: Math.max(1, stats.databases) } : null}
    />
    <StatCard label="CDN files" value={stats?.images ?? null} icon={HardDrive} hint="uploaded" />
</div>

<h2 class="section-title">Jump to</h2>
<div class="grid-auto">
    {#each LINKS as l (l.href)}
        <a class="card go" href={l.href}>
            <span class="ico"><l.icon size={20} /></span>
            <span class="txt">
                <strong>{l.label}</strong>
                <small>{l.blurb}</small>
            </span>
            <ArrowRight size={18} />
        </a>
    {/each}
</div>

<h2 class="section-title">Newest users</h2>
{#if newest.length === 0}
    <p class="muted">Nobody yet.</p>
{:else}
    <div class="grid-auto">
        {#each newest as u (u.id)}
            <a class="card person" href={`/admin/users/${u.id}`}>
                {#if u.avatar_url}<img src={u.avatar_url} alt="" />{:else}<span class="ph">{u.username[0]?.toUpperCase()}</span>{/if}
                <span class="who">
                    <strong>{u.username}</strong>
                    <small>joined {fmtDate(u.created_at)} · {u.database_count} database{u.database_count === 1 ? "" : "s"}</small>
                </span>
                <RoleBadge role={u.role} />
            </a>
        {/each}
    </div>
{/if}

<style>
    .stats {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
        gap: 1rem;
    }

    .go {
        display: flex;
        align-items: center;
        gap: 0.9rem;
    }

    .ico {
        display: grid;
        flex: none;
        place-items: center;
        width: 42px;
        height: 42px;
        border: 1px solid var(--line);
        border-radius: 12px;
        color: var(--accent);
    }

    .txt {
        display: grid;
        flex: 1;
        min-width: 0;
    }

    small {
        color: var(--muted);
    }

    .go > :global(svg) {
        color: var(--muted);
        transition: transform 0.2s, color 0.2s;
    }

    .go:hover > :global(svg) {
        color: var(--accent);
        transform: translateX(4px);
    }

    .person {
        display: flex;
        align-items: center;
        gap: 0.85rem;
    }

    .person img,
    .ph {
        flex: none;
        width: 46px;
        height: 46px;
        border-radius: 50%;
        object-fit: cover;
    }

    .ph {
        display: grid;
        place-items: center;
        background: var(--accent);
        color: var(--ink);
        font-weight: 700;
    }

    .who {
        display: grid;
        flex: 1;
        min-width: 0;
    }

    .who strong {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
</style>
