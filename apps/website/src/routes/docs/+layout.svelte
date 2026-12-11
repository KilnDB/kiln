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
    /* all deleted here bc no css was used waga */
</style>
