<script lang="ts">
    import { onMount } from "svelte";
    import { page } from "$app/state";
    import { loadUser } from "#lib/auth.svelte.ts";
    import { initTheme } from "#lib/theme.svelte.ts";
    import LoginModal from "#lib/components/auth/LoginModal.svelte";
    import Navbar from "#lib/components/nav/NavBar.svelte";
    import "../app.css";

    let { children } = $props();

    const APP_SCREENS = ["/dashboard", "/studio"];
    let showNav = $derived(
        !APP_SCREENS.some((p) => page.url.pathname === p || page.url.pathname.startsWith(`${p}/`)),
    );

    onMount(() => {
        initTheme();
        void loadUser();
    });
</script>

{#if showNav}<Navbar />{/if}

{@render children()}

<LoginModal />