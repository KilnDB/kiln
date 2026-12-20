<script lang="ts">
    import { onMount } from "svelte";
    import { page } from "$app/state";
    import { goto } from "$app/navigation";
    import {
        Box,
        Database as DatabaseIcon,
        Gauge,
        History,
        Image as ImageIcon,
        KeyRound,
        LayoutDashboard,
        LogOut,
        Settings,
        Share2,
        Radio
    } from "lucide-svelte";
    import BannedNotice from "#lib/components/internal/BannedNotice.svelte";
    import BetaWelcome from "#lib/components/internal/BetaWelcome.svelte";
    import ConfirmDialog from "#lib/components/internal/ConfirmDialog.svelte";
    import RoleBadge from "#lib/components/RoleBadge.svelte";
    import TermsGate from "#lib/components/internal/TermsGate.svelte";
    import { auth, loadUser, logout } from "#lib/auth.svelte.ts";
    import { confirmDialog } from "#lib/confirm.svelte.ts";
    import "#lib/dashboard.css";

    let { children } = $props();

    type Item = { href: string; label: string; icon: typeof Box; exact?: boolean };

    let groups = $derived<{ label: string; items: Item[] }[]>([
        {
            label: "",
            items: [{ href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true }],
        },
        {
            label: "Resources",
            items: [
                { href: "/dashboard/databases", label: "Databases", icon: DatabaseIcon },
                { href: "/dashboard/apps", label: "Apps", icon: Box },
                { href: "/dashboard/cdn", label: "CDN", icon: ImageIcon },
                { href: "/dashboard/streaming", label: "Streaming", icon: Radio },
            ],
        },
        {
            label: "Account",
            items: [
                { href: "/dashboard/activity", label: "Activity", icon: History },
                { href: "/dashboard/api-key", label: "API keys", icon: KeyRound },
                { href: "/dashboard/rate-limits", label: "Rate limits", icon: Gauge },
                { href: "/settings/account", label: "Settings", icon: Settings },
                { href: "/dashboard/referrals", label: "Referrals", icon: Share2 },
            ],
        },
    ]);

    const isActive = (item: Item) =>
        item.exact ? page.url.pathname === item.href : page.url.pathname.startsWith(item.href);

    onMount(async () => {
        await loadUser();
        if (!auth.user) await goto("/?signin=1");
    });

    async function signOut() {
        const ok = await confirmDialog({
            title: "Log out?",
            message: "You'll need to log in again to get back to your dashboard.",
            confirmLabel: "Log out",
        });
        if (!ok) return;

        await logout();
        await goto("/");
    }
</script>

<svelte:head>
    <title>dashboard · kiln</title>
</svelte:head>

<div class="dash">
    {#if auth.loading || !auth.user}
        <p class="boot">loading…</p>
    {:else if auth.user.role === "banned"}
        <BannedNotice />
    {:else if !auth.user.tos_accepted}
        <TermsGate />
    {:else}
        <div class="shell">
            <aside>
                <div class="profile">
                    {#if auth.user.avatar_url}
                        <img src={auth.user.avatar_url} alt="" />
                    {:else}
                        <span class="ph">{auth.user.login.slice(0, 1).toUpperCase()}</span>
                    {/if}
                    <strong>{auth.user.login}</strong>
                    <RoleBadge role={auth.user.role} />
                </div>

                <nav aria-label="Dashboard">
                    {#each groups as group}
                        <div class="group">
                            {#if group.label}<p class="label">{group.label}</p>{/if}
                            {#each group.items as item}
                                <a href={item.href} class:active={isActive(item)}>
                                    <item.icon size={18} />
                                    {item.label}
                                </a>
                            {/each}
                        </div>
                    {/each}
                </nav>

                <button class="out" type="button" onclick={signOut}><LogOut size={18} /> Log out</button>
            </aside>

            <main>{@render children()}</main>
        </div>
    {/if}

    <ConfirmDialog />
    <BetaWelcome />
</div>

<style>
    .boot {
        padding: 4rem 1.5rem;
        text-align: center;
        color: var(--muted);
        font-family: var(--font-display);
        font-size: 1.8rem;
    }

    .shell {
        display: grid;
        grid-template-columns: 270px minmax(0, 1fr);
        min-height: calc(100vh - var(--nav-h, 58px));
    }

    aside {
        position: sticky;
        top: var(--nav-h, 58px);
        display: flex;
        flex-direction: column;
        gap: 1.5rem;
        height: calc(100vh - var(--nav-h, 58px));
        padding: 1.75rem 1rem 1.25rem;
        overflow-y: auto;
        border-right: 1px solid var(--line);
        background: var(--card);
    }

    .profile {
        display: grid;
        justify-items: center;
        gap: 0.55rem;
        text-align: center;
    }

    .profile img,
    .ph {
        width: 84px;
        height: 84px;
        border-radius: 50%;
        object-fit: cover;
    }

    .ph {
        display: grid;
        place-items: center;
        background: var(--accent);
        color: var(--ink);
        font-size: 2.2rem;
        font-weight: 700;
    }

    .profile strong {
        max-width: 100%;
        overflow: hidden;
        font-size: 1.3rem;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    nav {
        display: grid;
        gap: 1.1rem;
    }

    .group {
        display: grid;
        gap: 0.2rem;
    }

    .label {
        margin: 0 0 0.25rem 0.8rem;
        color: var(--muted);
        font-size: 0.72rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
    }

    nav a {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 0.65rem 0.8rem;
        border-radius: 12px;
        color: var(--fg);
        font-weight: 500;
        text-decoration: none;
        transition: background 0.15s;
    }

    nav a:hover {
        background: var(--hover);
    }

    nav a.active {
        background: var(--hover-2);
    }

    .out {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        margin-top: auto;
        padding: 0.65rem 0.8rem;
        border: 0;
        border-radius: 12px;
        background: transparent;
        color: var(--muted);
        font: inherit;
        font-weight: 500;
        text-align: left;
        cursor: pointer;
        transition: background 0.15s, color 0.15s;
    }

    .out:hover {
        background: var(--hover);
        color: var(--fg);
    }

    main {
        width: 100%;
        max-width: 1100px;
        padding: 2.5rem clamp(1.25rem, 4vw, 3rem) 4rem;
    }

    @media (max-width: 860px) {
        .shell {
            grid-template-columns: 1fr;
        }

        aside {
            position: static;
            height: auto;
            gap: 1.1rem;
            border-right: 0;
            border-bottom: 1px solid var(--line);
        }

        .profile {
            grid-template-columns: auto 1fr;
            justify-items: start;
            align-items: center;
            text-align: left;
            column-gap: 1rem;
        }

        .profile img,
        .ph {
            grid-row: span 2;
            width: 56px;
            height: 56px;
        }

        .out {
            margin-top: 0;
        }
    }
</style>
