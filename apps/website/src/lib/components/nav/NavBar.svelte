<script lang="ts">
    import { onMount } from "svelte";
    import { page } from "$app/state";
    import { content } from "#lib/content.ts";
    import { auth } from "#lib/auth.svelte.ts";
    import { openLogin } from "#lib/login.svelte.ts";
    import NotificationBell from "#lib/components/dashboard/NotificationBell.svelte";
    import UserMenu from "#lib/components/homepage/UserMenu.svelte";

    let { sticky = false }: { sticky?: boolean } = $props();

    let isDev = $state(false);

    onMount(() => {
        const h = window.location.hostname;
        isDev = h === "localhost" || h === "127.0.0.1" || h === "[::1]";
    });

    const toHome = (href: string) => (href.startsWith("#") ? `/${href}` : href);

    const links = $derived.by(() => {
        const list = content.nav.map((l) => ({ label: l.label, href: toHome(l.href) }));
        if (!list.some((l) => l.href.startsWith("/docs"))) list.push({ label: "Docs", href: "/docs" });
        return list;
    });

    const active = (href: string) => !href.includes("#") && href !== "/" && page.url.pathname.startsWith(href);
</script>

{#if isDev}
    <div class="dev-banner" role="status">Dev environment</div>
{/if}

<header class="bar" class:sticky>
    <a class="brand" href="/">{content.brand}</a>

    <nav aria-label="Main">
        {#each links as l (l.href)}
            <a href={l.href} class:on={active(l.href)}>{l.label}</a>
        {/each}
        {#if auth.user?.role === "admin"}
            <a class="to-admin" href="/admin" class:on={page.url.pathname.startsWith("/admin")}>Admin</a>
        {/if}
    </nav>

    <div class="right">
        {#if auth.loading}
            <!-- buh -->
        {:else if auth.user}
            <NotificationBell />
            <UserMenu />
        {:else}
            <button class="login" type="button" onclick={openLogin}>Log in</button>
        {/if}
    </div>
</header>

<style>
    :global(:root) {
        --nav-h: 58px;
    }

    .dev-banner {
        box-sizing: border-box;
        padding: 0.35rem 1rem;
        background: #facc15;
        color: #1a1400;
        font-size: 0.8rem;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-align: center;
        text-transform: uppercase;
    }
    .bar {
        position: relative;
        z-index: 40;
        box-sizing: border-box;
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        gap: 1rem;
        min-height: var(--nav-h);
        padding: 0 clamp(1rem, 2vw, 1.5rem);
        border-bottom: 1px solid var(--line);
        background: var(--bg);
    }

    .bar.sticky {
        position: sticky;
        top: 0;
    }

    .brand {
        justify-self: start;
        color: var(--fg);
        font-family: var(--font-display);
        font-size: 1.9rem;
        line-height: 1;
        text-decoration: none;
    }

    nav {
        display: flex;
        align-items: center;
        gap: 0.4rem;
    }

    nav a {
        padding: 0.45rem 0.8rem;
        border-radius: 10px;
        color: var(--muted);
        font-weight: 500;
        text-decoration: none;
        transition: color 0.15s, background 0.15s;
    }

    nav a:hover,
    nav a.on {
        color: var(--fg);
        background: var(--hover);
    }

    .right {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 0.75rem;
        min-height: 40px;
    }

    .login {
        padding: 0.55rem 1.2rem;
        border: 0;
        border-radius: 12px;
        background: var(--accent);
        color: var(--ink);
        font: inherit;
        font-weight: 700;
        cursor: pointer;
        transition: transform 0.15s, filter 0.15s;
    }

    .login:hover {
        filter: brightness(1.08);
    }

     nav a.to-admin {
        color: #ff5a4f;
        font-weight: 700;
    }

    nav a.to-admin:hover,
    nav a.to-admin.on {
        color: #ff7a70;
        background: rgba(255, 90, 79, 0.12);
    }

    @media (max-width: 720px) {
        .bar {
            grid-template-columns: 1fr auto;
            padding-block: 0.5rem;
        }

        nav {
            grid-column: 1 / -1;
            grid-row: 2;
            justify-content: center;
            flex-wrap: wrap;
        }
    }
</style>
