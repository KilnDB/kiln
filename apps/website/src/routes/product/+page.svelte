<script lang="ts">
    import { products } from "#lib/products.ts";
    import NamedIcon from "#lib/components/NamedIcon.svelte";
</script>

<svelte:head>
    <title>Product · Kiln</title>
    <meta name="description" content="Databases, apps, a CDN, live streaming and realtime messages in one account." />
</svelte:head>

<section class="intro">
    <h1>Everything in one place</h1>
    <p>Databases, apps, files, live video and realtime messages, under a single account and a single bill.</p>
</section>

<section class="cards">
    {#each products as product (product.slug)}
        <a href={`/product/${product.slug}`}>
            <span class="icon"><NamedIcon name={product.icon} size={22} /></span>
            <strong>
                {product.name}
                {#if product.badge}<em>{product.badge}</em>{/if}
            </strong>
            <small>{product.tagline}</small>
        </a>
    {/each}
</section>

<style>
    .intro {
        display: grid;
        justify-items: center;
        gap: 0.8rem;
        max-width: 720px;
        margin: 0 auto;
        padding: clamp(3rem, 8vw, 6rem) 1.25rem 2rem;
        text-align: center;
    }

    h1 {
        margin: 0;
        font-family: var(--font-display);
        font-size: clamp(3rem, 8vw, 5rem);
        font-weight: 400;
        line-height: 1;
    }

    .intro p {
        margin: 0;
        color: var(--muted);
        font-size: 1.1rem;
        line-height: 1.6;
    }

    .cards {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 1rem;
        max-width: 1080px;
        margin: 0 auto;
        padding: 1rem 1.25rem 5rem;
    }

    a {
        display: grid;
        gap: 0.4rem;
        padding: 1.5rem;
        border: 1px solid var(--line);
        border-radius: 22px;
        background: var(--card);
        color: var(--fg);
        text-decoration: none;
        transition: border-color 0.2s, transform 0.2s;
    }

    a:hover {
        border-color: var(--accent-2);
    }

    .icon {
        display: grid;
        place-items: center;
        width: 46px;
        height: 46px;
        margin-bottom: 0.4rem;
        border: 1px solid var(--line);
        border-radius: 13px;
        color: var(--accent);
    }

    strong {
        display: inline-flex;
        align-items: center;
        gap: 0.6rem;
        font-size: 1.2rem;
    }

    em {
        padding: 0.05rem 0.55rem;
        border: 1px solid var(--accent-2);
        border-radius: 999px;
        color: var(--accent);
        font-size: 0.68rem;
        font-style: normal;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
    }

    small {
        color: var(--muted);
        line-height: 1.45;
    }

    @media (prefers-reduced-motion: reduce) {
        a {
            transition: none;
        }

        a:hover {
            transform: none;
        }
    }
</style>
