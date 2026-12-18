<script lang="ts">
    import { onMount } from "svelte";
    import { Check, ChevronLeft, ChevronRight, KeyRound, Plus, RefreshCw, Trash2, X } from "lucide-svelte";
    import { confirmDialog } from "../../lib/confirm.svelte";
    import { errMsg } from "../../lib/api";
    import { cellText, ph, q, type RunFn, type SqlType, type TableInfo } from "./sql";

    let {
        table,
        type,
        run,
        notify,
    }: {
        table: TableInfo;
        type: SqlType;
        run: RunFn;
        notify: (msg: string, ok?: boolean) => void;
    } = $props();

    const PAGE = 50;

    let rows = $state<Record<string, unknown>[]>([]);
    let total = $state(0);
    let page = $state(0);
    let loading = $state(false);
    let busy = $state(false);
    let error = $state("");
    let filter = $state("");
    let applied = $state("");

    let editing = $state<{ ri: number; col: string; text: string; isNull: boolean } | null>(null);
    let inserting = $state(false);
    let draft = $state<Record<string, string>>({});

    let pkCols = $derived(table.columns.filter((c) => c.pk));
    let editable = $derived(pkCols.length > 0);
    let pages = $derived(Math.max(1, Math.ceil(total / PAGE)));

    async function load() {
        loading = true;
        error = "";
        try {
            const where = applied.trim() ? ` WHERE ${applied}` : "";
            const order = pkCols.length ? ` ORDER BY ${pkCols.map((c) => q(c.name)).join(", ")}` : "";
            const [data, count] = await Promise.all([
                run(`SELECT * FROM ${q(table.name)}${where}${order} LIMIT ${PAGE} OFFSET ${page * PAGE}`),
                run(`SELECT count(*) AS n FROM ${q(table.name)}${where}`),
            ]);
            rows = data.rows ?? [];
            total = Number(count.rows?.[0]?.n ?? 0);
        } catch (e) {
            error = errMsg(e);
            notify(errMsg(e), false);
        } finally {
            loading = false;
        }
    }

    onMount(load);

    function applyFilter() {
        applied = filter;
        page = 0;
        load();
    }

    function go(delta: number) {
        page = Math.min(pages - 1, Math.max(0, page + delta));
        load();
    }

    async function write(text: string, params: unknown[], done: string) {
        busy = true;
        try {
            await run(text, params);
            notify(done);
            await load();
            return true;
        } catch (e) {
            error = errMsg(e);
            notify(errMsg(e), false);
            return false;
        } finally {
            busy = false;
        }
    }

    function startEdit(ri: number, name: string) {
        if (!editable || busy) return;
        const v = rows[ri]![name];
        editing = {
            ri,
            col: name,
            text: v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v),
            isNull: v === null,
        };
    }

    async function commitEdit() {
        const e = editing;
        if (!e) return;
        editing = null;

        const col = table.columns.find((c) => c.name === e.col)!;
        const row = rows[e.ri]!;
        const before = row[col.name];
        const same = e.isNull ? before === null : before != null && cellText(before) === e.text;
        if (same) return;

        const params: unknown[] = [e.isNull ? null : e.text];
        const where = pkCols
            .map((c, i) => {
                params.push(row[c.name]);
                return `${q(c.name)} = ${ph(type, i + 2, c)}`;
            })
            .join(" AND ");

        await write(
            `UPDATE ${q(table.name)} SET ${q(col.name)} = ${ph(type, 1, col)} WHERE ${where}`,
            params,
            `Updated ${table.name}.${col.name}`,
        );
    }

    async function removeRow(ri: number) {
        const row = rows[ri]!;
        const label = pkCols.map((c) => `${c.name} = ${cellText(row[c.name])}`).join(", ");
        const ok = await confirmDialog({
            title: "Delete this row?",
            message: `${table.name} where ${label}`,
            confirmLabel: "Delete",
            danger: true,
        });
        if (!ok) return;

        const params: unknown[] = [];
        const where = pkCols
            .map((c, i) => {
                params.push(row[c.name]);
                return `${q(c.name)} = ${ph(type, i + 1, c)}`;
            })
            .join(" AND ");
        await write(`DELETE FROM ${q(table.name)} WHERE ${where}`, params, `Deleted a row from ${table.name}`);
    }

    async function insertRow() {
        const cols = table.columns.filter((c) => (draft[c.name] ?? "") !== "");
        const params = cols.map((c) => draft[c.name]);
        const text = cols.length
            ? `INSERT INTO ${q(table.name)} (${cols.map((c) => q(c.name)).join(", ")}) VALUES (${cols
                  .map((c, i) => ph(type, i + 1, c))
                  .join(", ")})`
            : `INSERT INTO ${q(table.name)} DEFAULT VALUES`;

        if (await write(text, params, `Inserted a row into ${table.name}`)) {
            inserting = false;
            draft = {};
        }
    }

    function focus(node: HTMLInputElement) {
        node.focus();
        node.select();
    }

    const kind = (v: unknown) => (v === null || v === undefined ? "null" : typeof v);
</script>

<div class="te">
    <div class="bar">
        <strong>{table.name}</strong>
        <span class="count">{total} row{total === 1 ? "" : "s"}</span>

        <form
            class="filter"
            onsubmit={(e) => {
                e.preventDefault();
                applyFilter();
            }}
        >
            <span>WHERE</span>
            <input bind:value={filter} placeholder={`e.g. ${table.columns[0]?.name ?? "id"} > 10`} spellcheck="false" />
        </form>

        <button class="tb" onclick={load} disabled={loading} title="Refresh"><RefreshCw size={14} /></button>
        {#if editable}
            <button class="tb" onclick={() => (inserting = !inserting)}><Plus size={14} /> Insert row</button>
        {/if}

        <div class="pager">
            <button class="tb" onclick={() => go(-1)} disabled={page === 0 || loading} aria-label="Previous page">
                <ChevronLeft size={14} />
            </button>
            <span>{page + 1} / {pages}</span>
            <button class="tb" onclick={() => go(1)} disabled={page >= pages - 1 || loading} aria-label="Next page">
                <ChevronRight size={14} />
            </button>
        </div>
    </div>

    {#if !editable}
        <div class="note">No primary key, so this table is read-only here. Use a SQL tab to change it.</div>
    {/if}
    {#if error}<div class="err">{error}</div>{/if}

    <div class="scroll">
        <table>
            <thead>
                <tr>
                    <th class="n"></th>
                    {#each table.columns as c}
                        <th>
                            {#if c.pk}<span class="key"><KeyRound size={12} /></span>{/if}
                            {c.name}
                            <span class="type">{c.type}</span>
                        </th>
                    {/each}
                </tr>
            </thead>
            <tbody>
                {#if inserting}
                    <tr class="new">
                        <td class="n">
                            <button class="ic ok" onclick={insertRow} disabled={busy} aria-label="Save row"><Check size={14} /></button>
                            <button class="ic" onclick={() => (inserting = false)} aria-label="Cancel"><X size={14} /></button>
                        </td>
                        {#each table.columns as c}
                            <td>
                                <input
                                    bind:value={draft[c.name]}
                                    placeholder={c.default ?? (c.notNull ? "required" : "NULL")}
                                    spellcheck="false"
                                    onkeydown={(e) => e.key === "Enter" && insertRow()}
                                />
                            </td>
                        {/each}
                    </tr>
                {/if}

                {#each rows as row, ri}
                    <tr>
                        <td class="n">
                            <span class="idx">{page * PAGE + ri + 1}</span>
                            {#if editable}
                                <button class="ic del" onclick={() => removeRow(ri)} aria-label="Delete row">
                                    <Trash2 size={13} />
                                </button>
                            {/if}
                        </td>
                        {#each table.columns as c}
                            {#if editing && editing.ri === ri && editing.col === c.name}
                                <td class="editing">
                                    <div class="edit">
                                        <input
                                            use:focus
                                            bind:value={editing.text}
                                            disabled={editing.isNull}
                                            spellcheck="false"
                                            onkeydown={(e) => {
                                                if (e.key === "Enter") commitEdit();
                                                if (e.key === "Escape") editing = null;
                                            }}
                                            onblur={(e) => {
                                                if ((e.relatedTarget as HTMLElement | null)?.dataset.nullToggle) return;
                                                commitEdit();
                                            }}
                                        />
                                        <label data-null-toggle="1">
                                            <input type="checkbox" bind:checked={editing.isNull} data-null-toggle="1" /> NULL
                                        </label>
                                    </div>
                                </td>
                            {:else}
                                <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
                                <td
                                    class={kind(row[c.name])}
                                    class:ro={!editable}
                                    title={cellText(row[c.name])}
                                    ondblclick={() => startEdit(ri, c.name)}
                                >
                                    {cellText(row[c.name])}
                                </td>
                            {/if}
                        {/each}
                    </tr>
                {/each}

                {#if !loading && rows.length === 0 && !inserting}
                    <tr><td class="empty" colspan={table.columns.length + 1}>No rows</td></tr>
                {/if}
            </tbody>
        </table>
    </div>
</div>

<style>
    .te {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
        background: #1e1e1e;
        color: #cccccc;
    }

    .bar {
        display: flex;
        align-items: center;
        gap: 0.6rem;
        padding: 6px 10px;
        background: #252526;
        border-bottom: 1px solid #3c3c3c;
        font-size: 13px;
    }

    .count {
        color: #858585;
    }

    .filter {
        display: flex;
        flex: 1;
        align-items: center;
        gap: 6px;
        max-width: 420px;
        padding: 0 8px;
        background: #3c3c3c;
        border-radius: 3px;
    }

    .filter span {
        color: #569cd6;
        font-family: ui-monospace, Menlo, Consolas, monospace;
        font-size: 11px;
    }

    .filter input {
        flex: 1;
        min-width: 0;
        padding: 4px 0;
        background: transparent;
        border: 0;
        color: #cccccc;
        font: 12.5px ui-monospace, Menlo, Consolas, monospace;
        outline: none;
    }

    .tb {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 4px 8px;
        background: #3c3c3c;
        border: 0;
        border-radius: 3px;
        color: #cccccc;
        font: inherit;
        cursor: pointer;
    }

    .tb:hover:not(:disabled) {
        background: #4a4a4a;
    }

    .tb:disabled {
        opacity: 0.4;
        cursor: default;
    }

    .pager {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-left: auto;
        color: #858585;
    }

    .note,
    .err {
        padding: 6px 12px;
        font-size: 12.5px;
    }

    .note {
        background: #3b3b1e;
        color: #dcdcaa;
    }

    .err {
        background: #5a1d1d;
        color: #f48771;
    }

    .scroll {
        flex: 1;
        min-height: 0;
        overflow: auto;
    }

    table {
        border-collapse: collapse;
        font-family: ui-monospace, "Cascadia Code", Menlo, Consolas, monospace;
        font-size: 12.5px;
    }

    th,
    td {
        max-width: 360px;
        padding: 0 12px;
        height: 28px;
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
        font-weight: 600;
        border-bottom: 1px solid #3c3c3c;
    }

    .type {
        margin-left: 6px;
        color: #858585;
        font-weight: 400;
    }

    .key {
        display: inline-flex;
        margin-right: 4px;
        color: #dcdcaa;
        vertical-align: -1px;
    }

    tbody tr:hover td {
        background: #2a2d2e;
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

    td:not(.ro):not(.n):not(.editing):not(.empty) {
        cursor: cell;
    }

    .n {
        position: sticky;
        left: 0;
        z-index: 1;
        min-width: 64px;
        background: #1e1e1e;
        color: #858585;
        text-align: right;
    }

    th.n {
        z-index: 2;
        background: #252526;
    }

    .idx {
        margin-right: 6px;
    }

    .ic {
        display: none;
        padding: 2px;
        background: transparent;
        border: 0;
        color: #858585;
        cursor: pointer;
        vertical-align: middle;
    }

    tr:hover .ic,
    .new .ic {
        display: inline-flex;
    }

    .ic:hover {
        color: #f48771;
    }

    .ic.ok:hover {
        color: #89d185;
    }

    td.editing {
        padding: 0;
        max-width: none;
        background: #04395e;
    }

    .edit {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 0 8px;
    }

    .edit input[type="text"],
    .edit input:not([type]) {
        flex: 1;
        min-width: 140px;
        padding: 4px;
        background: #1e1e1e;
        border: 1px solid #007acc;
        color: #d4d4d4;
        font: inherit;
        outline: none;
    }

    .edit label {
        display: flex;
        align-items: center;
        gap: 4px;
        color: #cccccc;
        font-size: 11px;
    }

    .new td {
        padding: 0 4px;
        background: #232a2f;
    }

    .new input {
        width: 100%;
        min-width: 90px;
        padding: 4px 6px;
        background: #1e1e1e;
        border: 1px solid #3c3c3c;
        color: #d4d4d4;
        font: inherit;
        outline: none;
    }

    .new input:focus {
        border-color: #007acc;
    }

    .empty {
        padding: 2rem;
        color: #858585;
        text-align: center;
    }
</style>
