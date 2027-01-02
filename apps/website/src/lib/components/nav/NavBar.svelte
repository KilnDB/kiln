<script lang="ts">
    import { onMount, tick } from "svelte";
    import { page } from "$app/state";
    import { content } from "#lib/content.ts";
    import { auth } from "#lib/auth.svelte.ts";
    import { openLogin } from "#lib/login.svelte.ts";
    import { menus, plainLinks, type NavMenu } from "#lib/nav.ts";
    import NamedIcon from "#lib/components/NamedIcon.svelte";
    import NotificationBell from "#lib/components/dashboard/NotificationBell.svelte";
    import UserMenu from "#lib/components/homepage/UserMenu.svelte";
    import { ArrowRight, ChevronDown, Menu, X } from "lucide-svelte";

    let { sticky = false }: { sticky?: boolean } = $props();

    let isDev = $state(false);
    let sheet = $state(false);
    let open = $state<string | null>(null);
    let nav = $state<HTMLElement>();
    let burger = $state<HTMLElement>();
    let closeTimer: ReturnType<typeof setTimeout> | undefined;

    onMount(() => {
        const h = window.location.hostname;
        isDev =
            h === "localhost" ||
            h === "127.0.0.1" ||
            h === "[::1]";
    });

    const idFor = (label: string) => `menu-${label.toLowerCase()}`;

    const menuOn = (menu: NavMenu) =>
        !!menu.match?.some((prefix) => page.url.pathname.startsWith(prefix));

    const linkOn = (href: string) =>
        page.url.pathname === href ||
        (href !== "/" && page.url.pathname.startsWith(`${href}/`));

    function closeMenu() {
        sheet = false;
        open = null;
    }

    function show(label: string) {
        clearTimeout(closeTimer);
        open = label;
    }

    function hideSoon() {
        clearTimeout(closeTimer);
        closeTimer = setTimeout(() => (open = null), 140);
    }

    function toggle(label: string) {
        clearTimeout(closeTimer);
        open = open === label ? null : label;
    }

    async function triggerKey(e: KeyboardEvent, menu: NavMenu) {
        if (e.key !== "ArrowDown") return;
        e.preventDefault();
        open = menu.label;
        await tick();
        nav?.querySelector<HTMLElement>(`#${idFor(menu.label)} a`)?.focus();
    }

    function itemFocusOut(e: FocusEvent, menu: NavMenu) {
        const next = e.relatedTarget as Node | null;
        if (open === menu.label && next && !(e.currentTarget as HTMLElement).contains(next)) {
            open = null;
        }
    }

    function outside(e: PointerEvent) {
        if (!sheet && !open) return;

        const target = e.target as Node;

        if (nav?.contains(target) || burger?.contains(target)) {
            return;
        }

        closeMenu();
    }

    function handleKeydown(e: KeyboardEvent) {
        if (e.key !== "Escape") return;

        if (open) {
            const trigger = nav?.querySelector<HTMLElement>(`[aria-controls="${idFor(open)}"]`);
            open = null;
            trigger?.focus();
            return;
        }

        if (sheet) {
            sheet = false;
            burger?.focus();
        }
    }

    const mouse = (e: PointerEvent, then: () => void) => {
        if (e.pointerType === "mouse") then();
    };

    $effect(() => {
        void page.url.pathname;
        sheet = false;
        open = null;
    });
</script>

<svelte:window
    onpointerdown={outside}
    onkeydown={handleKeydown}
/>

{#if isDev}
    <div class="dev-banner" role="status">
        Dev environment
    </div>
{/if}

<header class="bar" class:sticky>
    <a class="brand" href="/" onclick={closeMenu}>
        {content.brand}
    </a>

    <nav
        class="menu"
        class:show={sheet}
        id="site-menu"
        aria-label="Main"
        bind:this={nav}
    >
        <ul>
            {#each menus as menu (menu.label)}
                <li>
                    <div
                        class="item"
                        role="presentation"
                        onpointerenter={(e) => mouse(e, () => show(menu.label))}
                        onpointerleave={(e) => mouse(e, hideSoon)}
                        onfocusout={(e) => itemFocusOut(e, menu)}
                    >
                        <button
                            type="button"
                            class="trigger"
                            class:on={menuOn(menu)}
                            class:open={open === menu.label}
                            aria-expanded={open === menu.label}
                            aria-controls={idFor(menu.label)}
                            aria-haspopup="true"
                            onclick={() => toggle(menu.label)}
                            onkeydown={(e) => triggerKey(e, menu)}
                        >
                            {menu.label}
                            <ChevronDown size={15} />
                        </button>

                        {#if open === menu.label}
                            <div class="wrap">
                                <div class="panel" class:wide={menu.groups.length > 1} id={idFor(menu.label)}>
                                    <div class="cols">
                                        {#each menu.groups as group, g (g)}
                                            <div class="group">
                                                {#if group.title}<h3>{group.title}</h3>{/if}

                                                {#each group.links as link (link.href)}
                                                    <a
                                                        class="link"
                                                        href={link.href}
                                                        target={link.external ? "_blank" : undefined}
                                                        rel={link.external ? "noopener" : undefined}
                                                        onclick={closeMenu}
                                                    >
                                                        {#if link.icon}
                                                            <span class="icon"><NamedIcon name={link.icon} /></span>
                                                        {/if}
                                                        <span class="text">
                                                            <strong>
                                                                {link.label}
                                                                {#if link.badge}<em>{link.badge}</em>{/if}
                                                            </strong>
                                                            {#if link.description}<small>{link.description}</small>{/if}
                                                        </span>
                                                    </a>
                                                {/each}
                                            </div>
                                        {/each}
                                    </div>

                                    {#if menu.footer}
                                        <a class="foot" href={menu.footer.href} onclick={closeMenu}>
                                            {menu.footer.label}
                                            <ArrowRight size={15} />
                                        </a>
                                    {/if}
                                </div>
                            </div>
                        {/if}
                    </div>
                </li>
            {/each}

            {#each plainLinks as link (link.href)}
                <li>
                    <a class="plain" href={link.href} class:on={linkOn(link.href)} onclick={closeMenu}>
                        {link.label}
                    </a>
                </li>
            {/each}

            {#if auth.user?.role === "admin"}
                <li>
                    <a
                        class="plain to-admin"
                        href="/admin"
                        class:on={page.url.pathname.startsWith("/admin")}
                        onclick={closeMenu}
                    >
                        Admin
                    </a>
                </li>
            {/if}
        </ul>
    </nav>

    <div class="right">
        {#if !auth.loading}
            {#if auth.user}
                <NotificationBell />
                <UserMenu />
            {:else}
                <button
                    class="login"
                    type="button"
                    onclick={openLogin}
                >
                    Log in
                </button>
            {/if}
        {/if}

        <button
            class="burger"
            type="button"
            bind:this={burger}
            aria-label={sheet ? "Close the menu" : "Open the menu"}
            aria-expanded={sheet}
            aria-controls="site-menu"
            onclick={() => (sheet = !sheet)}
        >
            {#if sheet}
                <X size={22} />
            {:else}
                <Menu size={22} />
            {/if}
        </button>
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

    ul {
        display: flex;
        align-items: center;
        gap: 0.2rem;
        margin: 0;
        padding: 0;
        list-style: none;
    }

    li {
        position: relative;
    }

    .trigger,
    .plain {
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;
        padding: 0.45rem 0.8rem;
        border: 0;
        border-radius: 10px;
        background: transparent;
        color: var(--muted);
        font: inherit;
        font-weight: 500;
        text-decoration: none;
        cursor: pointer;
        transition: color 0.15s, background 0.15s;
    }

    .trigger:hover,
    .trigger.on,
    .trigger.open,
    .plain:hover,
    .plain.on {
        color: var(--fg);
        background: var(--hover);
    }

    .trigger :global(svg) {
        transition: transform 0.18s;
    }

    .trigger.open :global(svg) {
        transform: rotate(180deg);
    }

    .plain.to-admin {
        color: #ff5a4f;
        font-weight: 700;
    }

    .plain.to-admin:hover,
    .plain.to-admin.on {
        color: #ff7a70;
        background: rgba(255, 90, 79, 0.12);
    }

    .wrap {
        position: absolute;
        top: 100%;
        left: 50%;
        z-index: 50;
        padding-top: 10px;
        transform: translateX(-50%);
    }

    .panel {
        min-width: 340px;
        max-width: calc(100vw - 2rem);
        padding: 0.6rem;
        border: 1px solid var(--line);
        border-radius: 18px;
        background: var(--surface);
        box-shadow: 0 24px 60px var(--shadow);
        animation: drop 0.14s ease both;
    }

    .panel.wide {
        width: 680px;
    }

    @keyframes drop {
        from {
            opacity: 0;
            transform: translateY(-6px);
        }
    }

    .cols {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: minmax(0, 1fr);
        gap: 0.25rem 0.5rem;
    }

    h3 {
        margin: 0;
        padding: 0.5rem 0.7rem 0.3rem;
        color: var(--muted);
        font-size: 0.72rem;
        font-weight: 700;
        letter-spacing: 0.12em;
        text-transform: uppercase;
    }

    .link {
        display: flex;
        align-items: flex-start;
        gap: 0.75rem;
        padding: 0.6rem 0.7rem;
        border-radius: 12px;
        color: var(--fg);
        text-decoration: none;
        transition: background 0.15s;
    }

    .link:hover,
    .link:focus-visible {
        background: var(--hover);
    }

    .icon {
        display: grid;
        flex: none;
        place-items: center;
        width: 34px;
        height: 34px;
        border: 1px solid var(--line);
        border-radius: 10px;
        color: var(--accent);
    }

    .text {
        display: grid;
        gap: 0.1rem;
        min-width: 0;
    }

    .text strong {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        font-weight: 600;
    }

    .text em {
        padding: 0.05rem 0.5rem;
        border: 1px solid var(--accent-2);
        border-radius: 999px;
        color: var(--accent);
        font-size: 0.68rem;
        font-style: normal;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
    }

    .text small {
        color: var(--muted);
        font-size: 0.85rem;
        line-height: 1.35;
    }

    .foot {
        display: flex;
        align-items: center;
        gap: 0.4rem;
        margin-top: 0.4rem;
        padding: 0.7rem 0.7rem 0.3rem;
        border-top: 1px solid var(--line);
        color: var(--accent);
        font-weight: 600;
        text-decoration: none;
    }

    .foot:hover {
        text-decoration: underline;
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
        transform: translateY(-1px);
    }

    .burger {
        display: none;
        place-items: center;
        width: 40px;
        height: 40px;
        border: 1px solid var(--line);
        border-radius: 12px;
        background: transparent;
        color: var(--fg);
        cursor: pointer;
    }

    .burger:hover {
        background: var(--hover);
    }

    @media (max-width: 860px) {
        .bar {
            grid-template-columns: 1fr auto;
        }

        .burger {
            display: grid;
        }

        .menu {
            display: none;
            position: absolute;
            top: 100%;
            right: 0;
            left: 0;
            max-height: calc(100dvh - var(--nav-h));
            overflow-y: auto;
            padding: 0.5rem 1rem 1rem;
            border-bottom: 1px solid var(--line);
            background: var(--bg);
        }

        .menu.show {
            display: block;
        }

        ul {
            flex-direction: column;
            align-items: stretch;
            gap: 0.1rem;
        }

        .trigger,
        .plain {
            width: 100%;
            box-sizing: border-box;
            justify-content: space-between;
            padding: 0.75rem 0.8rem;
        }

        .plain {
            justify-content: flex-start;
        }

        .wrap {
            position: static;
            padding: 0;
            transform: none;
        }

        .panel,
        .panel.wide {
            width: auto;
            min-width: 0;
            padding: 0.2rem 0 0.6rem 0.4rem;
            border: 0;
            background: transparent;
            box-shadow: none;
            animation: none;
        }

        .cols {
            grid-auto-flow: row;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        *,
        *::before,
        *::after {
            transition: none !important;
            animation: none !important;
        }
    }
</style>
