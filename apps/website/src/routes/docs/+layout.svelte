<script lang="ts">
    import { onMount } from "svelte";
    import { page } from "$app/state";
    import { auth, loadUser } from "#lib/auth.svelte.js";
    import "#lib/dashboard.css";

    let { children } = $props();

    let isApi = $derived(page.url.pathname.startsWith("/docs/api"));

    onMount(loadUser);
</script>

<svelte:head>
    <title>docs · kiln</title>
</svelte:head>

<div class="dash docs">
    <!-- <header class="top">
        <a class="brand" href="/">kiln</a>

        <div class="switch" role="tablist" aria-label="Documentation type">
            <a href="/docs" role="tab" aria-selected={!isApi} class:on={!isApi}>Guides</a>
            <a href="/docs/api" role="tab" aria-selected={isApi} class:on={isApi}>API reference</a>
        </div>

        <nav>
            {#if isApi}<a href="/docs/openapi.json">openapi.json</a>{/if}
            <a href="/">Home</a>
            {#if auth.user}<a href="/dashboard">Dashboard</a>{/if}
        </nav>
    </header> -->

    {@render children()}
</div>

<style>
    .top {
        position: sticky;
        top: 0;
        z-index: 10;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.9rem;
        padding: 0.9rem 1.5rem;
        background: rgba(26, 26, 26, 0.85);
        backdrop-filter: blur(10px);
        border-bottom: 1px solid var(--line);
    }

    .brand {
        font-family: var(--font-display);
        font-size: 2rem;
        line-height: 1;
        text-decoration: none;
    }

    .tag {
        padding: 0.1rem 0.7rem;
        border: 2px solid var(--accent-2);
        border-radius: 999px;
        color: var(--accent);
        font-family: var(--font-display);
        font-size: 1.2rem;
    }

    .switch {
        display: inline-flex;
        padding: 3px;
        margin-left: 0.5rem;
        border: 2px solid var(--line);
        border-radius: 999px;
    }

    .switch a {
        padding: 0.3rem 1rem;
        border-radius: 999px;
        color: var(--muted);
        font-weight: 600;
        text-decoration: none;
        transition: color 0.15s, background 0.15s;
    }

    .switch a:hover {
        color: var(--fg);
    }

    .switch a.on {
        background: var(--accent);
        color: var(--ink);
    }

    nav {
        display: flex;
        gap: 1.5rem;
        margin-left: auto;
    }

    nav a {
        color: var(--muted);
        font-weight: 500;
        text-decoration: none;
        transition: color 0.15s;
    }

    nav a:hover {
        color: var(--fg);
    }

    @media (max-width: 640px) {
        nav {
            display: none;
        }

        .switch {
            margin-left: auto;
        }
    }
</style>