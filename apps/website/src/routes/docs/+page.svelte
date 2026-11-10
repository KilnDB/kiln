<script lang="ts">
    import { onMount } from "svelte";
    import { goto } from "$app/navigation";
    import { ArrowRight } from "lucide-svelte";
    import { guides } from "../../lib/docs/guides";
    import { operations } from "../../lib/docs/spec";

    onMount(() => {
        const id = location.hash.slice(1);
        if (id && operations.some((o) => o.id === id)) {
            goto(`/docs/api#${id}`, { replaceState: true });
        }
    });
</script>

<svelte:head>
    <title>guides · kiln docs</title>
</svelte:head>

<main>
    <div class="page-head">
        <div>
            <h1>Documentation</h1>
            <p class="sub">How databases, CDN, and apps work on Kiln.</p>
        </div>
    </div>

    <div class="grid-cards">
        {#each guides as g (g.slug)}
            <a class="panel card" href={`/docs/guides/${g.slug}`}>
                <h2>{g.title}</h2>
                <p>{g.summary}</p>
                <span class="more">Read <ArrowRight size={15} /></span>
            </a>
        {/each}

        <a class="panel card api" href="/docs/api">
            <h2>API reference</h2>
            <p>Every endpoint, with examples and a Try it button that uses your login.</p>
            <span class="more">Open <ArrowRight size={15} /></span>
        </a>
    </div>
</main>

<style>
    main {
        max-width: 1100px;
        margin: 0 auto;
        padding: 2.5rem clamp(1.25rem, 4vw, 3rem) 5rem;
    }

    .card {
        display: flex;
        flex-direction: column;
        gap: 0.6rem;
        margin: 0;
        text-decoration: none;
        transition: border-color 0.2s, transform 0.2s;
    }

    .card:hover {
        border-color: var(--accent);
        /* transform: translateY(-3px); */
    }

    .card h2 {
        margin: 0;
    }

    .card p {
        flex: 1;
        margin: 0;
    }

    .card.api {
        border-style: dashed;
    }

    .more {
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;
        color: var(--accent);
        font-weight: 600;
    }
</style>