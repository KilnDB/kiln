<script lang="ts">
    import type { Snippet } from "svelte";

    let { title, subtitle = "", actions }: { title: string; subtitle?: string; actions?: Snippet } = $props();
</script>

<header class="head">
    <div>
        <h1>{title}</h1>
        {#if subtitle}<p>{subtitle}</p>{/if}
    </div>
    {#if actions}<div class="actions">{@render actions()}</div>{/if}
</header>

<style>
    .head {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        justify-content: space-between;
        gap: 1rem;
        margin-bottom: 1.5rem;
    }

    h1 {
        margin: 0;
        font-family: var(--font-display);
        font-size: clamp(2.2rem, 5vw, 2.8rem);
        font-weight: 400;
        line-height: 1;
    }

    p {
        max-width: 560px;
        margin: 0.5rem 0 0;
        color: var(--muted);
    }

    .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.6rem;
    }
</style>
