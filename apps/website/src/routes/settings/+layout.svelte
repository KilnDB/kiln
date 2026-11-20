<script lang="ts">
    import { onMount } from "svelte";
    import { page } from "$app/state";
    import { goto } from "$app/navigation";
    import { Palette, User } from "lucide-svelte";
    import ConfirmDialog from "#lib/components/internal/ConfirmDialog.svelte";
    import { auth, loadUser } from "#lib/auth.svelte.ts";
    import "#lib/dashboard.css";

    let { children } = $props();

    const links = [
        { href: "/settings/account", label: "Account", icon: User },
        { href: "/settings/appearance", label: "Appearance", icon: Palette },
    ];

    onMount(async () => {
        await loadUser();
        if (!auth.user) await goto("/?signin=1");
    });
</script>

<svelte:head>
    <title>settings · kiln</title>
</svelte:head>

<div class="dash">
    {#if auth.loading || !auth.user}
        <p class="boot">loading…</p>
    {:else}
        <div class="shell">
            <aside>
                <h2>Settings</h2>
                <nav>
                    {#each links as l}
                        <a href={l.href} class:active={page.url.pathname.startsWith(l.href)}>
                            <l.icon size={18} />
                            {l.label}
                        </a>
                    {/each}
                </nav>
            </aside>

            <main>{@render children()}</main>
        </div>
    {/if}

    <ConfirmDialog />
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
        grid-template-columns: 260px minmax(0, 1fr);
        gap: 2rem;
        max-width: 1100px;
        margin: 0 auto;
        padding: 2rem clamp(1rem, 3vw, 2rem) 4rem;
    }

    aside {
        position: sticky;
        top: 1.5rem;
        align-self: start;
        padding: 1.1rem 0.9rem;
        border: 1px solid var(--line);
        border-radius: 20px;
        background: var(--card);
    }

    aside h2 {
        margin: 0 0 0.75rem 0.6rem;
        font-family: var(--font-display);
        font-size: 1.7rem;
        font-weight: 400;
    }

    nav {
        display: grid;
        gap: 0.25rem;
    }

    nav a {
        display: flex;
        align-items: center;
        gap: 0.7rem;
        padding: 0.65rem 0.8rem;
        border-radius: 12px;
        color: var(--muted);
        font-weight: 500;
        text-decoration: none;
        transition: background 0.15s, color 0.15s;
    }

    nav a:hover {
        background: var(--hover);
        color: var(--fg);
    }

    nav a.active {
        background: var(--hover-2);
        color: var(--fg);
    }

    main {
        min-width: 0;
    }

    @media (max-width: 800px) {
        .shell {
            grid-template-columns: 1fr;
            gap: 1rem;
        }

        aside {
            position: static;
        }

        nav {
            grid-auto-flow: column;
            grid-auto-columns: 1fr;
        }
    }
</style>
