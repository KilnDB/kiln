<script lang="ts">
    import { ArrowRight } from "lucide-svelte";
    import { auth } from "#lib/auth.svelte.ts";
    import { openLogin } from "#lib/login.svelte.ts";
    import NamedIcon from "#lib/components/NamedIcon.svelte";
    import type { Product } from "#lib/products.ts";

    let { product }: { product: Product } = $props();
</script>

<section class="hero">
    <span class="mark"><NamedIcon name={product.icon} size={30} /></span>

    <div class="title">
        <h1>{product.name}</h1>
        {#if product.badge}<span class="badge">{product.badge}</span>{/if}
    </div>

    <p class="tagline">{product.tagline}</p>
    <p class="intro">{product.intro}</p>

    <div class="actions">
        {#if auth.user}
            <a class="primary" href="/dashboard">Open the dashboard <ArrowRight size={18} /></a>
        {:else}
            <button class="primary" type="button" onclick={openLogin}>Get started <ArrowRight size={18} /></button>
        {/if}

        {#if product.docs}
            <a class="ghost" href={product.docs}>Read the docs</a>
        {/if}
    </div>
</section>

<style>
    .hero {
        display: grid;
        justify-items: center;
        gap: 1rem;
        max-width: 780px;
        margin: 0 auto;
        padding: clamp(3rem, 8vw, 6rem) 1.25rem 2rem;
        text-align: center;
    }

    .mark {
        display: grid;
        place-items: center;
        width: 68px;
        height: 68px;
        border: 2px solid var(--line);
        border-radius: 20px;
        background: var(--card);
        color: var(--accent);
    }

    .title {
        display: flex;
        align-items: center;
        gap: 0.8rem;
    }

    h1 {
        margin: 0;
        font-family: var(--font-display);
        font-size: clamp(3rem, 8vw, 5rem);
        font-weight: 400;
        line-height: 1;
    }

    .badge {
        padding: 0.1rem 0.7rem;
        border: 1px solid var(--accent-2);
        border-radius: 999px;
        color: var(--accent);
        font-size: 0.75rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
    }

    .tagline {
        margin: 0;
        font-size: clamp(1.2rem, 3vw, 1.6rem);
        font-weight: 600;
    }

    .intro {
        max-width: 60ch;
        margin: 0;
        color: var(--muted);
        font-size: 1.05rem;
        line-height: 1.6;
    }

    .actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 0.75rem;
        margin-top: 0.75rem;
    }

    .primary,
    .ghost {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.8rem 1.5rem;
        border-radius: 999px;
        font: inherit;
        font-weight: 700;
        text-decoration: none;
        cursor: pointer;
        transition: transform 0.15s, filter 0.15s, background 0.15s;
    }

    .primary {
        border: 0;
        background: var(--accent);
        color: var(--ink);
    }

    .primary:hover {
        filter: brightness(1.08);
        /*transform: translateY(-2px);*/
    }

    .ghost {
        border: 1px solid var(--line);
        background: transparent;
        color: var(--fg);
    }

    .ghost:hover {
        background: var(--hover);
    }
</style>
