<script lang="ts">
    import type { Step } from "#lib/products.ts";

    let { steps }: { steps: Step[] } = $props();
</script>

<section class="how">
    <h2>How it works</h2>

    <ol>
        {#each steps as step, i (step.title)}
            <li>
                <span class="number">{i + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
            </li>
        {/each}
    </ol>
</section>

<style>
    .how {
        max-width: 1080px;
        margin: 0 auto;
        padding: 2.5rem 1.25rem;
    }

    h2 {
        margin: 0 0 1.5rem;
        font-family: var(--font-display);
        font-size: clamp(2rem, 5vw, 3rem);
        font-weight: 400;
        text-align: center;
    }

    ol {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
        gap: 1.5rem;
        margin: 0;
        padding: 0;
        list-style: none;
    }

    li {
        display: grid;
        gap: 0.4rem;
    }

    .number {
        display: grid;
        place-items: center;
        width: 38px;
        height: 38px;
        border-radius: 50%;
        background: var(--accent);
        color: var(--ink);
        font-weight: 700;
    }

    h3 {
        margin: 0.4rem 0 0;
        font-size: 1.1rem;
    }

    p {
        margin: 0;
        color: var(--muted);
        line-height: 1.55;
    }
</style>
