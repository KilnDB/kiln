<script lang="ts">
    import { cellText } from "./sql";

    let { columns, rows }: { columns: string[]; rows: Record<string, unknown>[] } = $props();

    const kind = (v: unknown) => (v === null || v === undefined ? "null" : typeof v);
</script>

<div class="wrap">
    <table>
        <thead>
            <tr>
                <th class="n">#</th>
                {#each columns as c}<th>{c}</th>{/each}
            </tr>
        </thead>
        <tbody>
            {#each rows as r, i}
                <tr>
                    <td class="n">{i + 1}</td>
                    {#each columns as c}
                        <td class={kind(r[c])} title={cellText(r[c])}>{cellText(r[c])}</td>
                    {/each}
                </tr>
            {/each}
        </tbody>
    </table>
</div>

<style>
    .wrap {
        height: 100%;
        overflow: auto;
    }

    table {
        border-collapse: collapse;
        font-family: ui-monospace, "Cascadia Code", Menlo, Consolas, monospace;
        font-size: 12.5px;
        color: #d4d4d4;
    }

    th,
    td {
        max-width: 360px;
        padding: 4px 12px;
        overflow: hidden;
        text-align: left;
        text-overflow: ellipsis;
        white-space: nowrap;
        border-right: 1px solid #2d2d2d;
        border-bottom: 1px solid #2d2d2d;
    }

    th {
        position: sticky;
        top: 0;
        z-index: 1;
        background: #252526;
        color: #cccccc;
        font-weight: 600;
        border-bottom: 1px solid #3c3c3c;
    }

    tbody tr:hover td {
        background: #2a2d2e;
    }

    .n {
        position: sticky;
        left: 0;
        min-width: 44px;
        background: #1e1e1e;
        color: #858585;
        text-align: right;
    }

    th.n {
        z-index: 2;
        background: #252526;
    }

    td.null {
        color: #858585;
        font-style: italic;
    }

    td.number {
        color: #b5cea8;
    }

    td.boolean {
        color: #569cd6;
    }
</style>