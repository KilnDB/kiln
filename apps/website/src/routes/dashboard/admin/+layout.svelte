<script lang="ts">
    import { page } from "$app/state";
    import { goto } from "$app/navigation";
    import { auth } from "../../../lib/auth.svelte";

    let { children } = $props();

    let isAdmin = $derived(auth.user?.role === "admin");

    $effect(() => {
        if (auth.user && !isAdmin) goto("/dashboard");
    });

    const tabs = [
        { href: "/dashboard/admin", label: "Users", exact: true },
        { href: "/dashboard/admin/databases", label: "All databases", exact: false },
        { href: "/dashboard/admin/limits", label: "Limits", exact: false },
        { href: "/dashboard/admin/beta", label: "Beta invites", exact: false },
    ];

    const active = (t: (typeof tabs)[number]) =>
        t.exact
            ? page.url.pathname === t.href || page.url.pathname.startsWith("/dashboard/admin/users")
            : page.url.pathname.startsWith(t.href);
</script>

{#if isAdmin}

    <div class="row tabs">
        {#each tabs as t}
            <a class="btn sm" class:ghost={!active(t)} href={t.href}>{t.label}</a>
        {/each}
    </div>

    {@render children()}
{/if}

<style>
    .tabs {
        margin-bottom: 1.75rem;
    }
</style>