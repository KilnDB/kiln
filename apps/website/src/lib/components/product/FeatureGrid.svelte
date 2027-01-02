<script lang="ts">
    import NamedIcon from "#lib/components/NamedIcon.svelte";
    import type { Feature } from "#lib/products.ts";

    let { features }: { features: Feature[] } = $props();
</script>

<section class="features" aria-label="Features">
    {#each features as feature (feature.title)}
        <article>
            <span class="icon"><NamedIcon name={feature.icon} size={20} /></span>
            <h3>{feature.title}</h3>
            <p>{feature.body}</p>
        </article>
    {/each}
</section>

<style>
    .features {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
        gap: 1rem;
        max-width: 1080px;
        margin: 0 auto;
        padding: 2rem 1.25rem;
    }

    article {
        padding: 1.4rem;
        border: 1px solid var(--line);
        border-radius: 20px;
        background: var(--card);
        transition: border-color 0.2s, transform 0.2s;
    }

    article:hover {
        border-color: var(--accent-2);
    }

    .icon {
        display: grid;
        place-items: center;
        width: 42px;
        height: 42px;
        border: 1px solid var(--line);
        border-radius: 12px;
        color: var(--accent);
    }

    h3 {
        margin: 1rem 0 0.4rem;
        font-size: 1.1rem;
    }

    p {
        margin: 0;
        color: var(--muted);
        line-height: 1.55;
    }

    @media (prefers-reduced-motion: reduce) {
        article {
            transition: none;
        }

        article:hover {
            transform: none;
        }
    }
</style>
