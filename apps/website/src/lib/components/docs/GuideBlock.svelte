<script lang="ts">
    import { Check, Copy, Info } from "lucide-svelte";
    import { copyText } from "../../api";
    import type { Block } from "../../docs/guides";
    import Inline from "./Inline.svelte";

    let { blocks }: { blocks: Block[] } = $props();

    let copied = $state(-1);

    async function copy(i: number, code: string) {
        if (await copyText(code)) {
            copied = i;
            setTimeout(() => (copied = copied === i ? -1 : copied), 1500);
        }
    }
</script>

{#each blocks as b, i}
    {#if b.type === "p"}
        <p><Inline text={b.text} /></p>
    {:else if b.type === "list"}
        <ul>
            {#each b.items as item}
                <li><Inline text={item} /></li>
            {/each}
        </ul>
    {:else if b.type === "code"}
        <figure class="code-block">
            {#if b.title}<figcaption>{b.title}</figcaption>{/if}
            <button class="copy" onclick={() => copy(i, b.code)} aria-label="Copy code">
                {#if copied === i}<Check size={14} /> Copied{:else}<Copy size={14} /> Copy{/if}
            </button>
            <pre>{b.code}</pre>
        </figure>
    {:else if b.type === "note"}
        <div class="note {b.tone ?? 'info'}">
            <Info size={17} />
            <p><Inline text={b.text} /></p>
        </div>
    {:else if b.type === "table"}
        <div class="table-wrap">
            <table>
                <thead>
                    <tr>{#each b.head as h}<th>{h}</th>{/each}</tr>
                </thead>
                <tbody>
                    {#each b.rows as row}
                        <tr>{#each row as cell}<td><Inline text={cell} /></td>{/each}</tr>
                    {/each}
                </tbody>
            </table>
        </div>
    {/if}
{/each}

<style>
    p {
        margin: 0 0 1rem;
        color: var(--muted);
        line-height: 1.7;
    }

    ul {
        margin: 0 0 1rem;
        padding-left: 1.3rem;
        color: var(--muted);
        line-height: 1.7;
    }

    li {
        margin-bottom: 0.35rem;
    }

    .code-block {
        position: relative;
        margin: 0 0 1.25rem;
    }

    figcaption {
        margin-bottom: 0.35rem;
        color: var(--muted);
        font-size: 0.82rem;
        font-weight: 600;
        letter-spacing: 0.03em;
    }

    pre {
        margin: 0;
        padding: 0.9rem 1rem;
        overflow: auto;
        border: 2px solid var(--line);
        border-radius: 14px;
        background: var(--bg);
        color: var(--fg);
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 0.86rem;
        line-height: 1.6;
    }

    .copy {
        position: absolute;
        top: 1.7rem;
        right: 0.6rem;
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;
        padding: 0.2rem 0.6rem;
        border: 1px solid var(--line);
        border-radius: 8px;
        background: var(--card);
        color: var(--muted);
        font: inherit;
        font-size: 0.8rem;
        cursor: pointer;
    }

    .copy:hover {
        color: var(--fg);
        border-color: var(--accent);
    }

    .code-block:not(:has(figcaption)) .copy {
        top: 0.6rem;
    }

    .note {
        display: flex;
        gap: 0.7rem;
        margin: 0 0 1.25rem;
        padding: 0.8rem 1rem;
        border: 2px solid var(--line);
        border-radius: 14px;
        background: var(--card);
    }

    .note :global(svg) {
        flex: none;
        margin-top: 0.2rem;
        color: var(--accent);
    }

    .note p {
        margin: 0;
    }

    .note.warn {
        border-color: rgba(255, 138, 128, 0.45);
    }

    .note.warn :global(svg) {
        color: #ff8a80;
    }

    .table-wrap {
        margin: 0 0 1.25rem;
        overflow-x: auto;
        border: 2px solid var(--line);
        border-radius: 14px;
    }

    table {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.92rem;
    }

    th,
    td {
        padding: 0.6rem 0.9rem;
        text-align: left;
        vertical-align: top;
    }

    th {
        background: var(--card);
        color: var(--accent);
        font-weight: 600;
        white-space: nowrap;
    }

    td {
        border-top: 1px solid var(--line);
        color: var(--muted);
        line-height: 1.55;
    }

    td:first-child {
        color: var(--fg);
        font-weight: 600;
    }
</style>