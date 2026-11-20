<script lang="ts">
    import { page } from "$app/state";
    import { content } from "#lib/content.ts";
    import { auth } from "#lib/auth.svelte.ts";
    import { openLogin } from "#lib/login.svelte.ts";
    import UserMenu from "#lib/components/homepage/UserMenu.svelte";

    let { sticky = false }: { sticky?: boolean } = $props();

    const toHome = (href: string) => (href.startsWith("#") ? `/${href}` : href);

    const links = $derived.by(() => {
        const list = content.nav.map((l) => ({ label: l.label, href: toHome(l.href) }));
        if (!list.some((l) => l.href.startsWith("/docs"))) list.push({ label: "Docs", href: "/docs" });
        return list;
    });

    const active = (href: string) => !href.includes("#") && href !== "/" && page.url.pathname.startsWith(href);
</script>

<header class="bar" class:sticky>
    <a class="brand" href="/">{content.brand}</a>

    <nav aria-label="Main">
        {#each links as l (l.href)}
            <a href={l.href} class:on={active(l.href)}>{l.label}</a>
        {/each}
    </nav>

    <div class="right">
        {#if auth.loading}
        <!-- buh -->
        {:else if auth.user}
            <UserMenu />
        {:else}
            <button class="login" type="button" onclick={openLogin}>Log in</button>
        {/if}
    </div>
</header>

<style>
    .bar {
        position: relative;
        z-index: 40;
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        gap: 1rem;
        padding: 0.7rem clamp(1rem, 2vw, 1.5rem);
        border-bottom: 1px solid var(--line);
    }

    .bar.sticky {
        position: sticky;
        top: 0;
        background: var(--bg);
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
        justify-content: flex-end;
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
        transform: translateY(-1px);
    }

    @media (max-width: 720px) {
        .bar {
            grid-template-columns: 1fr auto;
        }

        nav {
            grid-column: 1 / -1;
            grid-row: 2;
            justify-content: center;
            flex-wrap: wrap;
        }
    }
</style>
