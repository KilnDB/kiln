<script lang="ts">
    import { page } from "$app/state";
    import { policies } from "#lib/legal/policies.ts";
    import GuideBlock from "#lib/components/docs/GuideBlock.svelte";

    let policy = $derived(policies.find((p) => p.slug === page.params.slug));
</script>

<svelte:head>
    <title>{policy ? policy.title : "not found"} · kiln</title>
</svelte:head>

<div class="layout">
    <aside>
        <h3>Legal</h3>
        {#each policies as p (p.slug)}
            <a class="item" class:on={p.slug === policy?.slug} href={`/legal/${p.slug}`}>{p.title}</a>
        {/each}

        {#if policy}
            <h3 style="margin-top: 1.5rem">On this page</h3>
            {#each policy.sections as s (s.id)}
                <a class="item small" href={`#${s.id}`}>{s.title}</a>
            {/each}
        {/if}
    </aside>

    <main>
        {#if !policy}
            <div class="page-head">
                <div>
                    <h1>Page not found</h1>
                    <p class="sub"><a href="/legal">Back to legal</a></p>
                </div>
            </div>
        {:else}
            <div class="page-head">
                <div>
                    <h1>{policy.title}</h1>
                    <p class="sub">Last updated {policy.updated}</p>
                </div>
            </div>

            {#each policy.sections as s (s.id)}
                <section id={s.id}>
                    <h2>{s.title}</h2>
                    <GuideBlock blocks={s.blocks} />
                </section>
            {/each}
        {/if}
    </main>
</div>

<style>
    .layout {
        display: grid;
        grid-template-columns: 260px 1fr;
        max-width: 1180px;
        margin: 0 auto;
    }

    aside {
        position: sticky;
        top: 4.2rem;
        align-self: start;
        max-height: calc(100vh - 4.2rem);
        overflow-y: auto;
        padding: 1.5rem 1rem 2rem 1.5rem;
    }

    aside h3 {
        margin: 0 0 0.4rem;
        font-family: var(--font-display);
        font-weight: 400;
        font-size: 1.3rem;
        color: var(--accent);
    }

    .item {
        display: block;
        padding: 0.35rem 0.6rem;
        border-radius: 10px;
        color: var(--muted);
        text-decoration: none;
        transition: color 0.15s, background 0.15s;
    }

    .item:hover {
        color: var(--fg);
        background: var(--card);
    }

    .item.on {
        color: var(--ink);
        background: var(--accent);
        font-weight: 600;
    }

    .item.small {
        font-size: 0.9rem;
    }

    main {
        min-width: 0;
        max-width: 820px;
        padding: 2.5rem clamp(1.25rem, 4vw, 3rem) 5rem 1rem;
    }

    section {
        margin-bottom: 2.25rem;
        scroll-margin-top: 5rem;
    }

    section h2 {
        margin: 0 0 0.9rem;
        font-size: clamp(1.6rem, 4vw, 2.1rem);
        line-height: 1.15;
    }

    @media (max-width: 900px) {
        .layout {
            grid-template-columns: 1fr;
        }

        aside {
            position: static;
            max-height: none;
            padding-bottom: 0;
        }

        main {
            padding-left: 1.25rem;
        }
    }
</style>