<script lang="ts">
    import { page } from "$app/state";
    import { goto } from "$app/navigation";
    import { ChevronDown, ChevronUp, Database, Flame, FlaskConical, Gauge, Layers, LayoutDashboard, Users } from "lucide-svelte";
    import ConfirmDialog from "#lib/components/internal/ConfirmDialog.svelte";
    import TabLink from "#lib/components/admin/TabLink.svelte";
    import { auth } from "#lib/auth.svelte.ts";
    import "#lib/dashboard.css";
    import "#lib/admin.css";

    let { children } = $props();

    let ok = $derived(!auth.loading && auth.user?.role === "admin");

    $effect(() => {
        if (auth.loading) return;
        if (!auth.user) void goto("/?signin=1");
        else if (auth.user.role !== "admin") void goto("/dashboard");
    });

    let inPlans = $derived(/^\/admin\/(beta|limits)/.test(page.url.pathname));
    let plansOpen = $state(false);

    $effect(() => {
        if (inPlans) plansOpen = true;
    });
</script>

<svelte:head>
    <title>admin · kiln</title>
</svelte:head>

<div class="dash admin">
    {#if ok}
        <div class="side-bar-layout">
            <aside class="side-bar">
                <h1>Admin</h1>

                <nav class="link-list" aria-label="Admin">
                    <TabLink title="Overview" href="/admin" icon={LayoutDashboard} exact />
                    <TabLink title="Users" href="/admin/users" icon={Users} />
                    <TabLink title="Databases" href="/admin/databases" icon={Database} />
                    <TabLink title="Plans" icon={Layers} active={inPlans} onclick={() => (plansOpen = !plansOpen)}>
                        {#snippet trailing()}
                            {#if plansOpen}<ChevronUp size={16} />{:else}<ChevronDown size={16} />{/if}
                        {/snippet}
                    </TabLink>

                    {#if plansOpen}
                        <div class="indent link-list">
                            <TabLink title="Beta invites" href="/admin/beta" icon={FlaskConical} />
                            <TabLink title="Limits" href="/admin/limits" icon={Gauge} />
                        </div>
                    {/if}
                </nav>
            </aside>

            <div class="content">{@render children()}</div>
        </div>
    {:else}
        <p class="boot">checking access…</p>
    {/if}

    <ConfirmDialog />
</div>

<style>
    .side-bar-layout {
        display: grid;
        grid-template-columns: 260px minmax(0, 1fr);
        gap: 1.5rem;
        max-width: 1400px;
        margin: 0 auto;
        padding: 1.5rem clamp(1rem, 2vw, 2rem) 4rem;
    }

    .side-bar {
        position: sticky;
        top: calc(var(--nav-h, 58px) + 1.25rem);
        align-self: start;
        display: flex;
        flex-direction: column;
        gap: 1rem;
        min-height: calc(100vh - var(--nav-h, 58px) - 3rem);
        padding: 1.25rem 0.9rem;
        border: 1px solid var(--line);
        border-radius: 18px;
        background: var(--card);
    }

    h1 {
        margin: 0 0 0.25rem 0.6rem;
        font-family: var(--font-display);
        font-size: 2rem;
        font-weight: 400;
        line-height: 1;
    }

    .link-list {
        display: grid;
        gap: 0.2rem;
    }

    .indent {
        margin-left: 1rem;
        padding-left: 0.5rem;
        border-left: 1px solid var(--line);
    }

    .content {
        display: flex;
        flex-direction: column;
        min-width: 0;
    }

    @media (max-width: 860px) {
        .side-bar-layout {
            grid-template-columns: 1fr;
        }

        .side-bar {
            position: static;
            min-height: 0;
        }
    }
</style>
