<script lang="ts">
    import type { Snippet } from "svelte";

    let {
        layout = "grid",
        buttons,
        preview,
        children,
    }: {
        layout?: "grid" | "list";
        buttons?: Snippet;
        preview?: Snippet;
        children: Snippet;
    } = $props();
</script>

<article class="item" class:list={layout === "list"}>
    {#if buttons}<div class="buttons">{@render buttons()}</div>{/if}
    {#if preview}<div class="preview">{@render preview()}</div>{/if}
    <div class="info">{@render children()}</div>
</article>

<style>
    .item {
        display: flex;
        gap: 0.6rem;
        padding: 0.75rem;
        border: 1px solid var(--line);
        border-radius: 12px;
        background: var(--card);
        transition: border-color 0.15s;
    }

    .item:hover {
        border-color: var(--accent-2);
    }

    .buttons {
        display: flex;
        flex-direction: column;
        gap: 0.1rem;
    }

    .preview {
        display: grid;
        flex: none;
        place-items: center;
        align-self: center;
        width: 96px;
        height: 96px;
        overflow: hidden;
        border-radius: 12px;
        background: var(--hover);
    }

    .preview :global(img) {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }

    .info {
        display: grid;
        flex: 1;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        align-content: center;
        gap: 0.7rem 0.75rem;
        min-width: 0;
        margin-left: 0.4rem;
    }

    .info :global(.field) {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        min-width: 0;
        overflow: hidden;
        color: var(--fg);
        font-size: 0.875rem;
        font-weight: 500;
        text-decoration: none;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .info :global(.field svg) {
        flex: none;
        color: var(--muted);
    }

    .info :global(.field.end) {
        justify-self: end;
        color: var(--muted);
    }

    .info :global(a.field:hover) {
        color: var(--accent);
    }

    .info :global(.field.name) {
        font-size: 1rem;
        font-weight: 700;
    }

    .list {
        align-items: center;
    }

    .list .buttons {
        flex-direction: row;
    }

    .list .preview {
        width: 48px;
        height: 48px;
        border-radius: 10px;
    }

    .list .info {
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 0.3rem 1rem;
    }

    .list .info :global(.field.end) {
        justify-self: start;
    }

    @media (max-width: 560px) {
        .list {
            flex-wrap: wrap;
        }
    }
</style>
