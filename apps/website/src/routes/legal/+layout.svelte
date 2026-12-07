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

    .draft {
        padding: 0.6rem 1.5rem;
        background: #5a1d1d;
        color: #f48771;
        text-align: center;
        font-size: 0.9rem;
        font-weight: 600;
    }
</style>
