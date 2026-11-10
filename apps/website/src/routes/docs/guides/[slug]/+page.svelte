<script lang="ts">
    import { page } from "$app/state";
    import { ChevronLeft, ChevronRight } from "lucide-svelte";
    import { guides } from "../../../../lib/docs/guides";
    import GuideBlocks from "../../../../lib/components/docs/GuideBlock.svelte";

    let guide = $derived(guides.find((g) => g.slug === page.params.slug));
    let index = $derived(guide ? guides.indexOf(guide) : -1);
    let prev = $derived(index > 0 ? guides[index - 1] : undefined);
    let next = $derived(index >= 0 ? guides[index + 1] : undefined);
</script>

<svelte:head>
    <title>{guide ? guide.title : "not found"} · kiln docs</title>
</svelte:head>

<div class="layout">
    <aside>
        <h3>Guides</h3>
        {#each guides as g (g.slug)}
            <a class="item" class:on={g.slug === guide?.slug} href={`/docs/guides/${g.slug}`}>{g.title}</a>
        {/each}

        {#if guide}
            <h3 style="margin-top: 1.5rem">On this page</h3>
            {#each guide.sections as s (s.id)}
                <a class="item small" href={`#${s.id}`}>{s.title}</a>
            {/each}
        {/if}
    </aside>

    <main>
        {#if !guide}
            <div class="page-head">
                <div>
                    <h1>Guide not found</h1>
                    <p class="sub"><a href="/docs">Back to the guides</a></p>
                </div>
            </div>
        {:else}
            <div class="page-head">
                <div>
                    <h1>{guide.title}</h1>
                    <p class="sub">{guide.summary}</p>
                </div>
            </div>

            {#each guide.sections as s (s.id)}
                <section id={s.id}>
                    <h2>{s.title}</h2>
                    <GuideBlocks blocks={s.blocks} />
                </section>
            {/each}

            <nav class="pager">
                {#if prev}
                    <a href={`/docs/guides/${prev.slug}`}><ChevronLeft size={16} /> {prev.title}</a>
                {:else}
                    <span></span>
                {/if}
                {#if next}
                    <a href={`/docs/guides/${next.slug}`}>{next.title} <ChevronRight size={16} /></a>
                {/if}
            </nav>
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
        padding: 2.5rem clamp(1.25rem, 4vw, 3rem) 5rem 1rem;
    }

    section {
        margin-bottom: 2.5rem;
        scroll-margin-top: 5rem;
    }

    section h2 {
        margin: 0 0 0.9rem;
        font-size: clamp(1.8rem, 4vw, 2.4rem);
        line-height: 1.1;
    }

    .pager {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        margin-top: 3rem;
        padding-top: 1.5rem;
        border-top: 1px solid var(--line);
    }

    .pager a {
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;
        padding: 0.5rem 1rem;
        border: 2px solid var(--line);
        border-radius: 999px;
        color: var(--fg);
        font-weight: 600;
        text-decoration: none;
        transition: border-color 0.15s;
    }

    .pager a:hover {
        border-color: var(--accent);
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