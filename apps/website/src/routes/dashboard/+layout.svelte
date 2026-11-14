<script lang="ts">
    import { onMount } from "svelte";
    import { page } from "$app/state";
    import { goto } from "$app/navigation";
    import ConfirmDialog from "#lib/components/internal/ConfirmDialog.svelte";
    import BannedNotice from "#lib/components/internal/BannedNotice.svelte";
    import { confirmDialog } from "#lib/confirm.svelte.js";
    import { auth, loadUser, logout } from "#lib/auth.svelte.js";
    import {
        Database as DatabaseIcon,
        History,
        Image as ImageIcon,
        KeyRound,
        LayoutDashboard,
        LogOut,
        Shield,
        Box,
    } from "lucide-svelte";
    import "#lib/dashboard.css";
    import BetaWelcome from "#lib/components/internal/BetaWelcome.svelte";
    import TermsGate from "#lib/components/internal/TermsGate.svelte";
    import NotificationBell from "#lib/components/dashboard/NotificationBell.svelte";

    let { children } = $props();

    const links = [
        { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
        { href: "/dashboard/databases", label: "Databases", icon: DatabaseIcon, exact: false },
        { href: "/dashboard/cdn", label: "CDN", icon: ImageIcon, exact: false },
        { href: "/dashboard/apps", label: "Apps", icon: Box, exact: false },
        { href: "/dashboard/api-key", label: "API key", icon: KeyRound, exact: false },
        { href: "/dashboard/activity", label: "Activity", icon: History, exact: false },
    ];

    const isActive = (l: (typeof links)[number]) =>
        l.exact ? page.url.pathname === l.href : page.url.pathname.startsWith(l.href);

    onMount(async () => {
        await loadUser();
        if (!auth.user) await goto("/");
    });

    async function signOut() {
        const ok = await confirmDialog({
            title: "Log out?",
            message: "You'll need to log in with GitHub again to get back to your dashboard.",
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
                <a class="brand" href="/">kiln</a>

                <nav class="side">
                    {#each links as l}
                        <a href={l.href} class:active={isActive(l)}>
                            <l.icon size={18} />
                            {l.label}
                        </a>
                    {/each}
                    {#if auth.user.role === "admin"}
                        <a href="/dashboard/admin" class:active={page.url.pathname.startsWith("/dashboard/admin")}>
                            <Shield size={18} />
                            Admin
                        </a>
                    {/if}
                </nav>

                <div class="me">
                    {#if auth.user.avatar_url}
                        <img src={auth.user.avatar_url} alt="" />
                    {/if}
                    <span>{auth.user.login}</span>
                    <button onclick={signOut} aria-label="Log out" title="Log out">
                        <LogOut size={18} />
                    </button>
                </div>
            </aside>

            <main>{@render children()}</main>
        </div>

        <div class="bell-corner">
            <NotificationBell />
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
        grid-template-columns: 240px 1fr;
        min-height: 100vh;
    }

    .bell-corner {
        position: fixed;
        top: 1.25rem;
        right: clamp(1rem, 2.5vw, 2rem);
        z-index: 40;
    }

    aside {
        position: sticky;
        top: 0;
        height: 100vh;
        display: flex;
        flex-direction: column;
        gap: 1.5rem;
        padding: 1.25rem 1rem;
        border-right: 1px solid var(--line);
    }

    .brand {
        padding: 0 0.6rem;
        font-family: var(--font-display);
        font-size: 2.3rem;
        line-height: 1;
        text-decoration: none;
    }

    .side {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
    }

    .side a {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        padding: 0.6rem 0.8rem;
        border-radius: 14px;
        color: var(--muted);
        font-weight: 500;
        text-decoration: none;
        transition: color 0.15s, background 0.15s;
    }

    .side a:hover {
        color: var(--fg);
        background: var(--card);
    }

    .side a.active {
        color: var(--ink);
        background: var(--accent);
    }

    .me {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        margin-top: auto;
        padding: 0.6rem;
        border: 2px solid var(--line);
        border-radius: 16px;
    }

    .me img {
        width: 34px;
        height: 34px;
        border-radius: 50%;
    }

    .me span {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        font-weight: 600;
    }

    .me button {
        display: grid;
        place-items: center;
        padding: 0.3rem;
        border: 0;
        border-radius: 10px;
        background: transparent;
        color: var(--muted);
        cursor: pointer;
    }

    .me button:hover {
        color: var(--fg);
    }

    main {
        width: 100%;
        max-width: 1100px;
        padding: 2.5rem clamp(1.25rem, 4vw, 3rem) 4rem;
    }

    @media (max-width: 1400px) {
        main {
            padding-top: 4.5rem;
        }
    }

    @media (max-width: 760px) {
        .shell {
            grid-template-columns: 1fr;
        }

        aside {
            position: static;
            height: auto;
            flex-direction: row;
            flex-wrap: wrap;
            align-items: center;
            padding-right: 4.5rem;
            border-right: 0;
            border-bottom: 1px solid var(--line);
        }

        .side {
            flex-direction: row;
            flex-wrap: wrap;
        }

        .me {
            margin-top: 0;
            margin-left: auto;
        }

        main {
            padding-top: 2.5rem;
        }
    }
</style>