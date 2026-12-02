<script lang="ts">
    import "#lib/dashboard.css";
    import { hasPlaceholders } from "#lib/legal/config.ts";

    let { children } = $props();
</script>

<svelte:head>
    <title>legal · kiln</title>
</svelte:head>

<div class="dash legal">
    <!-- <header class="top">
        <a class="brand" href="/">kiln</a>
        <nav>
            <a href="/docs">Docs</a>
            <a href="/">Home</a>
        </nav>
    </header> -->

    {#if hasPlaceholders}
        <div class="draft">
            DRAFT: some details are still [in brackets]. Fill them in at <code>src/lib/legal/config.ts</code> before
            publishing.
        </div>
    {/if}

    {@render children()}
</div>

<style>
    .legal {
        min-height: 100vh;
    }

    .top {
        position: sticky;
        top: 0;
        z-index: 10;
        display: flex;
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

    nav {
        display: flex;
        gap: 1.5rem;
        margin-left: auto;
    }

    nav a {
        color: var(--muted);
        font-weight: 500;
        text-decoration: none;
    }

    nav a:hover {
        color: var(--fg);
    }

    .draft {
        padding: 0.6rem 1.5rem;
        background: #5a1d1d;
        color: #f48771;
        text-align: center;
        font-size: 0.9rem;
        font-weight: 600;
    }
</style>