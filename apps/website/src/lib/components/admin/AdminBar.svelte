<script lang="ts">
    import { page } from "$app/state";
    import { ArrowLeft, Database, FlaskConical, Gauge, LayoutGrid, Users } from "lucide-svelte";
    import { auth } from "#lib/auth.svelte.ts";
    import { content } from "#lib/content.ts";

    const tabs = [
        { href: "/admin", label: "Overview", icon: LayoutGrid, exact: true },
        { href: "/admin/users", label: "Users", icon: Users, exact: false },
        { href: "/admin/databases", label: "Databases", icon: Database, exact: false },
        { href: "/admin/beta", label: "Beta invites", icon: FlaskConical, exact: false },
        { href: "/admin/limits", label: "Limits", icon: Gauge, exact: false },
    ];

    const on = (t: (typeof tabs)[number]) =>
        t.exact ? page.url.pathname === t.href : page.url.pathname.startsWith(t.href);
</script>

<header class="bar">
    <a class="brand" href="/admin" aria-label="Admin home">
        <span class="word">{content.brand}</span>
        <span class="tag"><i></i>Admin</span>
    </a>

    <nav aria-label="Admin">
        {#each tabs as t (t.href)}
            <a href={t.href} class:on={on(t)} aria-current={on(t) ? "page" : undefined}>
                <t.icon size={16} />
                <span>{t.label}</span>
            </a>
        {/each}
    </nav>

    <div class="right">
        <a class="exit" href="/dashboard"><ArrowLeft size={15} /> <span>Exit admin</span></a>
        {#if auth.user?.avatar_url}<img src={auth.user.avatar_url} alt="" />{/if}
    </div>
</header>

<style>
    .bar {
        position: sticky;
        top: 0;
        z-index: 40;
        display: grid;
        grid-template-columns: auto 1fr auto;
        align-items: center;
        gap: 1.25rem;
        min-height: 60px;
        padding: 0 clamp(1rem, 2vw, 1.75rem);
        background: var(--bg);
        background: color-mix(in srgb, var(--bg) 78%, transparent);
        -webkit-backdrop-filter: blur(14px);
        backdrop-filter: blur(14px);
        border-bottom: 1px solid var(--line);
    }

    .bar::after {
        content: "";
        position: absolute;
        right: 0;
        bottom: -1px;
        left: 0;
        height: 1px;
        background: linear-gradient(90deg, transparent, var(--admin), var(--accent), transparent);
        opacity: 0.55;
        pointer-events: none;
    }

    .brand {
        display: inline-flex;
        align-items: center;
        gap: 0.7rem;
        color: var(--fg);
        text-decoration: none;
    }

    .word {
        font-family: var(--font-display);
        font-size: 1.9rem;
        line-height: 1;
    }

    .tag {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        padding: 0.18rem 0.65rem;
        border: 1px solid rgba(255, 107, 97, 0.5);
        border-radius: 999px;
        background: var(--admin-soft);
        color: var(--admin);
        font-size: 0.72rem;
        font-weight: 800;
        letter-spacing: 0.1em;
        text-transform: uppercase;
    }

    .tag i {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--admin);
        animation: pulse 2s ease-in-out infinite;
    }

    @keyframes pulse {
        50% {
            opacity: 0.35;
            transform: scale(0.7);
        }
    }

    nav {
        display: flex;
        justify-content: center;
        gap: 0.25rem;
        overflow-x: auto;
        scrollbar-width: none;
    }

    nav::-webkit-scrollbar {
        display: none;
    }

    nav a {
        position: relative;
        display: inline-flex;
        flex: none;
        align-items: center;
        gap: 0.5rem;
        padding: 0.5rem 0.85rem;
        border-radius: 12px;
        color: var(--muted);
        font-weight: 500;
        text-decoration: none;
        transition: color 0.15s, background 0.15s;
    }

    nav a:hover {
        color: var(--fg);
        background: var(--hover);
    }

    nav a.on {
        color: var(--fg);
        background: var(--hover-2);
    }

    nav a.on::after {
        content: "";
        position: absolute;
        right: 22%;
        bottom: -9px;
        left: 22%;
        height: 2px;
        border-radius: 2px;
        background: var(--admin);
    }

    .right {
        display: flex;
        align-items: center;
        gap: 0.75rem;
    }

    .exit {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        color: var(--muted);
        font-size: 0.9rem;
        text-decoration: none;
    }

    .exit:hover {
        color: var(--fg);
    }

    img {
        width: 34px;
        height: 34px;
        border-radius: 50%;
    }

    @media (max-width: 900px) {
        .bar {
            grid-template-columns: 1fr auto;
        }

        nav {
            grid-column: 1 / -1;
            grid-row: 2;
            justify-content: flex-start;
            padding-bottom: 0.5rem;
        }

        nav a.on::after {
            bottom: -2px;
        }

        .exit span {
            display: none;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .tag i {
            animation: none;
        }
    }
</style>
