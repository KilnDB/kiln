<script lang="ts">
    import { ArrowRight } from "lucide-svelte";
    import { auth } from "#lib/auth.svelte.ts";
    import { openLogin } from "#lib/login.svelte.ts";
    import { products, type Product } from "#lib/products.ts";
    import NamedIcon from "#lib/components/NamedIcon.svelte";
    import FeatureGrid from "#lib/components/product/FeatureGrid.svelte";
    import HowItWorks from "#lib/components/product/HowItWorks.svelte";
    import ProductHero from "#lib/components/product/ProductHero.svelte";

    let { data }: { data: { product: Product } } = $props();

    const product = $derived(data.product);
    const others = $derived(products.filter((p) => p.slug !== product.slug));
</script>

<svelte:head>
    <title>{product.name} · Kiln</title>
    <meta name="description" content={product.tagline} />
</svelte:head>

<ProductHero {product} />
<FeatureGrid features={product.features} />
<HowItWorks steps={product.steps} />

{#if product.code}
    <section class="sample">
        <h2>{product.code.label}</h2>
        <pre>{product.code.text}</pre>
    </section>
{/if}

<section class="more">
    <h2>More from Kiln</h2>

    <div class="cards">
        {#each others as other (other.slug)}
            <a href={`/product/${other.slug}`}>
                <span class="icon"><NamedIcon name={other.icon} size={20} /></span>
                <strong>{other.name}</strong>
                <small>{other.tagline}</small>
            </a>
        {/each}
    </div>
</section>

<section class="cta">
    <h2>Ready to fire it up?</h2>

    {#if auth.user}
        <a class="button" href="/dashboard">Open the dashboard <ArrowRight size={18} /></a>
    {:else}
        <button class="button" type="button" onclick={openLogin}>Get started <ArrowRight size={18} /></button>
    {/if}
</section>

<style>
    h2 {
        margin: 0 0 1.5rem;
        font-family: var(--font-display);
        font-size: clamp(2rem, 5vw, 3rem);
        font-weight: 400;
        text-align: center;
    }

    .sample {
        max-width: 780px;
        margin: 0 auto;
        padding: 2.5rem 1.25rem;
    }

    pre {
        margin: 0;
        padding: 1.2rem 1.4rem;
        overflow-x: auto;
        border: 1px solid var(--line);
        border-radius: 16px;
        background: var(--card);
        font-size: 0.9rem;
        line-height: 1.6;
    }

    .more {
        max-width: 1080px;
        margin: 0 auto;
        padding: 2.5rem 1.25rem;
    }

    .cards {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 1rem;
    }

    .cards a {
        display: grid;
        gap: 0.3rem;
        padding: 1.2rem;
        border: 1px solid var(--line);
        border-radius: 18px;
        color: var(--fg);
        text-decoration: none;
        transition: border-color 0.2s, background 0.2s;
    }

    .cards a:hover {
        border-color: var(--accent-2);
        background: var(--hover);
    }

    .icon {
        display: grid;
        place-items: center;
        width: 38px;
        height: 38px;
        margin-bottom: 0.4rem;
        border: 1px solid var(--line);
        border-radius: 11px;
        color: var(--accent);
    }

    small {
        color: var(--muted);
        line-height: 1.4;
    }

    .cta {
        display: grid;
        justify-items: center;
        padding: 3rem 1.25rem 5rem;
    }

    .button {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.85rem 1.8rem;
        border: 0;
        border-radius: 999px;
        background: var(--accent);
        color: var(--ink);
        font: inherit;
        font-weight: 700;
        text-decoration: none;
        cursor: pointer;
        transition: transform 0.15s, filter 0.15s;
    }

    .button:hover {
        filter: brightness(1.08);

    }
</style>
