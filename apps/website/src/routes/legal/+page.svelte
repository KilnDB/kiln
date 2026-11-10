<script lang="ts">
    import { ArrowRight } from "lucide-svelte";
    import { policies } from "../../lib/legal/policies";
</script>

<main>
    <div class="page-head">
        <div>
            <h1>Legal</h1>
            <p class="sub">The rules for using Kiln, and how we protect you and your data.</p>
        </div>
    </div>

    <div class="grid-cards">
        {#each policies as p (p.slug)}
            <a class="panel card" href={`/legal/${p.slug}`}>
                <h2>{p.title}</h2>
                <p>{p.summary}</p>
                <span class="more">Read <ArrowRight size={15} /></span>
            </a>
        {/each}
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
        transform: translateY(-3px);
    }

    .card h2 {
        margin: 0;
    }

    .card p {
        flex: 1;
        margin: 0;
    }

    .more {
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;
        color: var(--accent);
        font-weight: 600;
    }
</style>