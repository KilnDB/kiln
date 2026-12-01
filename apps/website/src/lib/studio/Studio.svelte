<script lang="ts">
    import { onMount } from "svelte";
    import { goto } from "$app/navigation";
    import {
        ArrowLeft,
        ChevronDown,
        ChevronRight,
        Download,
        FileCode2,
        Files,
        KeyRound,
        Play,
        Plus,
        RefreshCw,
        Table2,
        X,
    } from "lucide-svelte";
    import { auth, loadUser } from "../../lib/auth.svelte";
    import { api, errMsg, type Db } from "../../lib/api";
    import { confirmDialog } from "../../lib/confirm.svelte";
    import ConfirmDialog from "../components/internal/ConfirmDialog.svelte";
    import CodeEditor from "./CodeEditor.svelte";
    import DataGrid from "./DataGrid.svelte";
    import TableEditor from "./TableEditor.svelte";
    import { isSql, loadSchema, toCsv, type QueryResult, type RunFn, type TableInfo } from "./sql";
    import "#lib/dashboard.css";

    let { id, apiBase, backHref }: { id: string; apiBase: string; backHref: string } = $props();

    type QueryTab = { id: string; kind: "query"; title: string; text: string };
    type TableTab = { id: string; kind: "table"; title: string; table: string };
    type Tab = QueryTab | TableTab;
    type Result = {
        ok: boolean;
        read: boolean;
        error?: string;
        columns: string[];
        rows: Record<string, unknown>[];
        count: number;
        truncated: boolean;
        affected: number | null;
        ms: number;
    };

    const DEFAULT_SQL = "-- Ctrl+Enter runs the query, or only the selected part\nSELECT 1;\n";

    let db = $state<Db | null>(null);
    let error = $state("");
    let ready = $state(false);
    let starting = $state(false);

    let tables = $state<TableInfo[]>([]);
    let schemaLoading = $state(false);
    let schemaError = $state("");
    let expanded = $state<Record<string, boolean>>({});
    let tablesOpen = $state(true);
    let sidebarOpen = $state(true);

    let tabs = $state<Tab[]>([]);
    let activeId = $state("");
    let counter = $state(0);
    let results = $state<Record<string, Result>>({});
    let running = $state(false);
    let panel = $state<"results" | "messages">("results");
    let logs = $state<{ at: string; ok: boolean; text: string }[]>([]);
    let statusText = $state("Ready");
    let cursor = $state({ line: 1, col: 1 });
    let split = $state(55);
    let qEl = $state<HTMLDivElement>();
    let editor = $state<{ run: () => void }>();

    let active = $derived(tabs.find((t) => t.id === activeId));
    let type = $derived(db && isSql(db.type) ? db.type : null);

    const run: RunFn = (sqlText, params = []) =>
        api<QueryResult>(`${apiBase}/${id}/query`, {
            method: "POST",
            json: params.length ? { sql: sqlText, params } : { sql: sqlText },
        });

    function notify(text: string, ok = true) {
        logs = [{ at: new Date().toLocaleTimeString(), ok, text }, ...logs].slice(0, 100);
        statusText = text;
    }

    const storeKey = () => `kiln_studio:${id}`;

    function restore(): boolean {
        try {
            const saved = JSON.parse(localStorage.getItem(storeKey()) ?? "null") as {
                tabs: QueryTab[];
                active: string;
                n: number;
            } | null;
            if (saved?.tabs?.length) {
                tabs = saved.tabs;
                activeId = tabs.some((t) => t.id === saved.active) ? saved.active : tabs[0]!.id;
                counter = saved.n ?? tabs.length;
                return true;
            }
        } catch {}
        return false;
    }

    async function setup() {
        if (ready) return;
        if (!restore()) newQuery(DEFAULT_SQL);
        ready = true;
        await loadTables();
    }

    onMount(async () => {
        await loadUser();
        if (!auth.user) return void (await goto("/"));
        if (auth.user.role === "banned") return void (await goto("/dashboard"));
        if (window.innerWidth < 800) sidebarOpen = false;

        try {
            db = (await api<{ database: Db }>(`${apiBase}/${id}`)).database;
            if (isSql(db.type) && db.status === "running") await setup();
        } catch (e) {
            error = errMsg(e);
        }
    });

    async function startDb() {
        if (!db) return;
        starting = true;
        try {
            await api(`${apiBase}/${id}/start`, { method: "POST" });
            db.status = "running";
            await setup();
        } catch (e) {
            error = errMsg(e);
        } finally {
            starting = false;
        }
    }

    let saveTimer: ReturnType<typeof setTimeout>;
    $effect(() => {
        if (!ready) return;
        const payload = JSON.stringify({
            tabs: tabs.filter((t) => t.kind === "query"),
            active: activeId,
            n: counter,
        });
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
            try {
                localStorage.setItem(storeKey(), payload);
            } catch {}
        }, 400);
    });

    async function loadTables() {
        if (!type) return;
        schemaLoading = true;
        schemaError = "";
        try {
            tables = await loadSchema(type, run);
        } catch (e) {
            schemaError = errMsg(e);
        } finally {
            schemaLoading = false;
        }
    }

    function newQuery(text = "") {
        counter += 1;
        const tab: QueryTab = { id: `q${Date.now().toString(36)}${counter}`, kind: "query", title: `Query ${counter}`, text };
        tabs.push(tab);
        activeId = tab.id;
    }

    function openTable(name: string) {
        const existing = tabs.find((t) => t.kind === "table" && t.table === name);
        if (existing) {
            activeId = existing.id;
            return;
        }
        const tab: TableTab = { id: `t${Date.now().toString(36)}`, kind: "table", title: name, table: name };
        tabs.push(tab);
        activeId = tab.id;
    }

    async function closeTab(tab: Tab) {
        if (tab.kind === "query" && tab.text.trim() && tab.text !== DEFAULT_SQL) {
            const ok = await confirmDialog({
                title: `Close ${tab.title}?`,
                message: "Its contents will be lost.",
                confirmLabel: "Close",
                danger: true,
            });
            if (!ok) return;
        }
        const i = tabs.findIndex((t) => t.id === tab.id);
        tabs.splice(i, 1);
        delete results[tab.id];
        if (activeId === tab.id) activeId = tabs[Math.min(i, tabs.length - 1)]?.id ?? "";
        if (tabs.length === 0) newQuery(DEFAULT_SQL);
    }

    async function execute(tab: QueryTab, text: string) {
        if (!text.trim() || running) return;
        running = true;
        const started = performance.now();
        const read = /^\s*(select|with|values|show|explain|pragma|table)\b/i.test(text);

        try {
            const r = await run(text);
            const ms = Math.round(performance.now() - started);
            const rows = r.rows ?? [];
            const columns = r.columns ?? (rows[0] ? Object.keys(rows[0]) : []);
            const affected = r.rowsAffected ?? r.affected ?? null;
            const count = r.count ?? rows.length;

            results[tab.id] = { ok: true, read, columns, rows, count, truncated: !!r.truncated, affected, ms };
            notify(read ? `${count} row${count === 1 ? "" : "s"} · ${ms} ms` : `Done${affected != null ? ` · ${affected} row(s) affected` : ""} · ${ms} ms`);
            if (/\b(create|alter|drop|rename)\b/i.test(text)) loadTables();
        } catch (e) {
            const ms = Math.round(performance.now() - started);
            results[tab.id] = { ok: false, read, error: errMsg(e), columns: [], rows: [], count: 0, truncated: false, affected: null, ms };
            notify(errMsg(e), false);
        } finally {
            panel = "results";
            running = false;
        }
    }

    function downloadCsv(tab: QueryTab) {
        const res = results[tab.id];
        if (!res?.columns.length) return;
        const blob = new Blob([toCsv(res.columns, res.rows)], { type: "text/csv" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${tab.title.toLowerCase().replace(/\s+/g, "-")}.csv`;
        a.click();
        URL.revokeObjectURL(a.href);
    }

    function startDrag(e: PointerEvent) {
        e.preventDefault();
        const move = (ev: PointerEvent) => {
            if (!qEl) return;
            const r = qEl.getBoundingClientRect();
            split = Math.min(85, Math.max(15, ((ev.clientY - r.top) / r.height) * 100));
        };
        const up = () => {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", up);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
    }
</script>

<svelte:head>
    <title>{db?.name ?? "studio"} · kiln</title>
</svelte:head>

<div class="studio">
    <header class="title">
        <a class="back" href={backHref}><ArrowLeft size={14} /> Back</a>
        <span class="spacer"></span>
    </header>

    {#if !db}
        <div class="center">{error || "Loading…"}</div>
    {:else if !type}
        <div class="center">
            <h2>Studio supports Postgres and SQLite</h2>
            <p>Use the console on the database page for {db.type}.</p>
            <a class="primary" href={backHref}>Back to the database</a>
        </div>
    {:else if db.status !== "running"}
        <div class="center">
            <h2>This database is {db.status}</h2>
            <p>Start it to use Studio.</p>
            {#if error}<p class="bad">{error}</p>{/if}
            <button class="primary" onclick={startDb} disabled={starting}>
                {starting ? "Starting…" : "Start database"}
            </button>
        </div>
    {:else}
        <div class="workbench">
            <div class="body">
                <nav class="activity">
                    <button class:on={sidebarOpen} onclick={() => (sidebarOpen = !sidebarOpen)} title="Explorer">
                        <Files size={22} />
                    </button>
                    <button onclick={() => newQuery(DEFAULT_SQL)} title="New query"><Plus size={22} /></button>
                </nav>

                {#if sidebarOpen}
                    <aside class="side">
                        <div class="side-head">
                            <span>EXPLORER</span>
                            <button onclick={() => newQuery(DEFAULT_SQL)} title="New query"><Plus size={15} /></button>
                        </div>

                        <div class="sec">
                            <div class="sec-title">
                                <button class="sec-toggle" onclick={() => (tablesOpen = !tablesOpen)}>
                                    {#if tablesOpen}<ChevronDown size={14} />{:else}<ChevronRight size={14} />{/if}
                                    TABLES
                                    <span class="badge">{tables.length}</span>
                                </button>
                                <button onclick={loadTables} disabled={schemaLoading} title="Refresh tables">
                                    <RefreshCw size={13} />
                                </button>
                            </div>

                            {#if tablesOpen}
                                {#if schemaError}<p class="bad small">{schemaError}</p>{/if}
                                {#if !schemaLoading && !schemaError && tables.length === 0}
                                    <p class="muted small">No tables yet. Create one in a query tab.</p>
                                {/if}

                                {#each tables as tb (tb.name)}
                                    <div class="tree">
                                        <button
                                            class="chev"
                                            onclick={() => (expanded[tb.name] = !expanded[tb.name])}
                                            aria-label="Toggle columns"
                                        >
                                            {#if expanded[tb.name]}<ChevronDown size={14} />{:else}<ChevronRight size={14} />{/if}
                                        </button>
                                        <button
                                            class="item"
                                            class:on={active?.kind === "table" && active.table === tb.name}
                                            onclick={() => openTable(tb.name)}
                                        >
                                            <Table2 size={14} />
                                            {tb.name}
                                        </button>
                                    </div>
                                    {#if expanded[tb.name]}
                                        {#each tb.columns as c (c.name)}
                                            <div class="col">
                                                {#if c.pk}<span class="pk"><KeyRound size={11} /></span>{:else}<span class="pk"></span>{/if}
                                                {c.name}
                                                <span class="muted">{c.type}</span>
                                            </div>
                                        {/each}
                                    {/if}
                                {/each}
                            {/if}
                        </div>
                    </aside>
                {/if}

                <section class="group">
                    <div class="tabbar">
                        {#each tabs as tab (tab.id)}
                            <div class="tab" class:on={tab.id === activeId}>
                                <button class="tab-label" onclick={() => (activeId = tab.id)}>
                                    {#if tab.kind === "query"}<FileCode2 size={14} />{:else}<Table2 size={14} />{/if}
                                    {tab.title}
                                </button>
                                <button class="tab-close" onclick={() => closeTab(tab)} aria-label="Close tab">
                                    <X size={14} />
                                </button>
                            </div>
                        {/each}
                        <button class="addtab" onclick={() => newQuery(DEFAULT_SQL)} title="New query"><Plus size={16} /></button>
                    </div>

                    <div class="content">
                        {#if active?.kind === "query"}
                            {@const tab = active}
                            {@const res = results[tab.id]}
                            <div class="qtab" bind:this={qEl}>
                                <div class="toolbar">
                                    <button class="run" onclick={() => editor?.run()} disabled={running}>
                                        <Play size={13} /> {running ? "Running…" : "Run"}
                                    </button>
                                    <span class="muted">Ctrl+Enter · runs the selection if there is one</span>
                                </div>

                                <div class="editor" style="height: {split}%">
                                    {#key tab.id}
                                        <CodeEditor
                                            bind:this={editor}
                                            initial={tab.text}
                                            dialect={type}
                                            {tables}
                                            onchange={(v) => (tab.text = v)}
                                            onrun={(text) => execute(tab, text)}
                                            oncursor={(line, col) => (cursor = { line, col })}
                                        />
                                    {/key}
                                </div>

                                <!-- svelte-ignore a11y_no_static_element_interactions -->
                                <div class="divider" onpointerdown={startDrag}></div>

                                <div class="output">
                                    <div class="out-tabs">
                                        <button class:on={panel === "results"} onclick={() => (panel = "results")}>RESULTS</button>
                                        <button class:on={panel === "messages"} onclick={() => (panel = "messages")}>
                                            MESSAGES
                                            {#if logs.length}<span class="badge">{logs.length}</span>{/if}
                                        </button>
                                        {#if res?.ok}
                                            <span class="muted info">
                                                {res.read
                                                    ? `${res.count} row${res.count === 1 ? "" : "s"}${res.truncated ? " (truncated)" : ""}`
                                                    : `${res.affected ?? 0} affected`}
                                                · {res.ms} ms
                                            </span>
                                        {/if}
                                        {#if res?.ok && res.columns.length}
                                            <button class="csv" onclick={() => downloadCsv(tab)}>
                                                <Download size={13} /> CSV
                                            </button>
                                        {/if}
                                    </div>

                                    <div class="out-body">
                                        {#if panel === "messages"}
                                            <div class="log">
                                                {#each logs as l}
                                                    <div class:bad={!l.ok}><span class="muted">{l.at}</span> {l.text}</div>
                                                {:else}
                                                    <div class="muted">Nothing yet.</div>
                                                {/each}
                                            </div>
                                        {:else if !res}
                                            <div class="empty">Run a query to see results here.</div>
                                        {:else if !res.ok}
                                            <pre class="errbox">{res.error}</pre>
                                        {:else if res.columns.length}
                                            <DataGrid columns={res.columns} rows={res.rows} />
                                        {:else if res.read}
                                            <div class="empty">No rows returned.</div>
                                        {:else}
                                            <div class="empty">Done{res.affected != null ? ` · ${res.affected} row(s) affected` : ""}.</div>
                                        {/if}
                                    </div>
                                </div>
                            </div>
                        {:else if active?.kind === "table"}
                            {@const tab = active}
                            {@const info = tables.find((t) => t.name === tab.table)}
                            {#if info}
                                {#key tab.id}
                                    <TableEditor table={info} type={type} {run} {notify} />
                                {/key}
                            {:else}
                                <div class="empty">{schemaLoading ? "Loading…" : `Table "${tab.table}" no longer exists.`}</div>
                            {/if}
                        {/if}
                    </div>
                </section>
            </div>

            <footer class="status">
                <span class="dot"></span>
                <span>{db.name}</span>
                <span>{db.type}</span>
                {#if db.role && db.role !== "owner"}<span>{db.role}</span>{/if}
                <span class="msg" class:bad={logs[0] && !logs[0].ok}>{statusText}</span>
                <span class="spacer"></span>
                {#if active?.kind === "query"}<span>Ln {cursor.line}, Col {cursor.col}</span>{/if}
                <span>SQL</span>
                <span>{type === "postgres" ? "PostgreSQL" : "SQLite"}</span>
            </footer>
        </div>
    {/if}
</div>

<div class="dash"><ConfirmDialog /></div>

<style>
    .studio {
        --vs-bg: #1e1e1e;
        --vs-side: #252526;
        --vs-activity: #333333;
        --vs-border: #3c3c3c;
        --vs-hover: #2a2d2e;
        --vs-fg: #cccccc;
        --vs-muted: #858585;
        --vs-status: var(--accent-2);

        display: grid;
        grid-template-rows: 32px 1fr;
        height: 100vh;
        height: 100dvh;
        background: var(--vs-bg);
        color: var(--vs-fg);
        font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
        font-size: 13px;
        overflow: hidden;
    }

    button {
        font: inherit;
        color: inherit;
        cursor: pointer;
    }

    .muted {
        color: var(--vs-muted);
    }

    .bad {
        color: #f48771;
    }

    .small {
        padding: 4px 16px;
        font-size: 12px;
    }

    .spacer {
        flex: 1;
    }

    .title {
        display: flex;
        align-items: center;
        padding: 0 10px;
        background: #3c3c3c;
        border-bottom: 1px solid #252526;
    }

    .back {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        width: 90px;
        color: var(--vs-fg);
        text-decoration: none;
    }

    .back:hover {
        color: #fff;
    }

    .title::after {
        content: "";
        width: 90px;
    }

    .center {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        padding: 2rem;
        text-align: center;
    }

    .center h2 {
        margin: 0;
        font-family: var(--font-display);
        font-weight: 400;
        font-size: 2.2rem;
        color: var(--accent);
    }

    .center p {
        margin: 0;
        color: var(--vs-muted);
    }

    .primary {
        margin-top: 0.75rem;
        padding: 7px 16px;
        background: var(--accent);
        border: 0;
        border-radius: 3px;
        color: var(--ink);
        font-weight: 600;
        text-decoration: none;
    }

    .primary:disabled {
        opacity: 0.6;
    }

    .workbench {
        display: grid;
        grid-template-rows: 1fr 22px;
        min-height: 0;
    }

    .body {
        display: flex;
        min-height: 0;
    }

    .activity {
        display: flex;
        flex: none;
        flex-direction: column;
        width: 48px;
        background: var(--vs-activity);
    }

    .activity button {
        display: grid;
        place-items: center;
        height: 48px;
        background: transparent;
        border: 0;
        border-left: 2px solid transparent;
        color: var(--vs-muted);
    }

    .activity button:hover {
        color: #fff;
    }

    .activity button.on {
        color: #fff;
        border-left-color: var(--accent);
    }

    .side {
        display: flex;
        flex: none;
        flex-direction: column;
        width: 260px;
        background: var(--vs-side);
        overflow-y: auto;
    }

    .side-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 12px 8px 20px;
        color: var(--vs-muted);
        font-size: 11px;
        letter-spacing: 0.06em;
    }

    .side-head button,
    .sec-title > button:last-child {
        display: grid;
        place-items: center;
        padding: 3px;
        background: transparent;
        border: 0;
        border-radius: 3px;
        color: var(--vs-muted);
    }

    .side-head button:hover,
    .sec-title > button:last-child:hover {
        color: #fff;
        background: #3c3c3c;
    }

    .sec-title {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding-right: 10px;
    }

    .sec-toggle {
        display: flex;
        flex: 1;
        align-items: center;
        gap: 4px;
        padding: 4px 8px;
        background: transparent;
        border: 0;
        color: var(--vs-fg);
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.05em;
        text-align: left;
    }

    .badge {
        padding: 0 6px;
        background: var(--accent-2);
        border-radius: 8px;
        color: var(--ink);
        font-size: 10px;
        font-weight: 700;
    }

    .tree {
        display: flex;
        align-items: center;
    }

    .chev {
        display: grid;
        place-items: center;
        width: 26px;
        height: 24px;
        background: transparent;
        border: 0;
        color: var(--vs-muted);
    }

    .item {
        display: flex;
        flex: 1;
        align-items: center;
        gap: 6px;
        height: 24px;
        padding: 0 8px 0 0;
        background: transparent;
        border: 0;
        color: var(--vs-fg);
        text-align: left;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .item:hover,
    .tree:hover {
        background: var(--vs-hover);
    }

    .item.on {
        color: #fff;
        background: #37373d;
    }

    .col {
        display: flex;
        align-items: center;
        gap: 4px;
        height: 22px;
        padding-left: 40px;
        color: #9cdcfe;
        font-size: 12px;
        font-family: ui-monospace, Menlo, Consolas, monospace;
    }

    .col .muted {
        margin-left: auto;
        padding-right: 12px;
        font-family: system-ui, sans-serif;
        font-size: 11px;
    }

    .pk {
        display: inline-flex;
        width: 12px;
        color: #dcdcaa;
    }

    .group {
        display: flex;
        flex: 1;
        flex-direction: column;
        min-width: 0;
        min-height: 0;
    }

    .tabbar {
        display: flex;
        flex: none;
        align-items: stretch;
        background: var(--vs-side);
        overflow-x: auto;
    }

    .tab {
        display: flex;
        align-items: center;
        background: #2d2d2d;
        border-right: 1px solid var(--vs-bg);
        border-top: 1px solid transparent;
        color: var(--vs-muted);
    }

    .tab.on {
        background: var(--vs-bg);
        border-top-color: var(--accent);
        color: #fff;
    }

    .tab-label {
        display: flex;
        align-items: center;
        gap: 6px;
        height: 35px;
        padding: 0 4px 0 12px;
        background: transparent;
        border: 0;
        white-space: nowrap;
    }

    .tab-close {
        display: grid;
        place-items: center;
        margin-right: 6px;
        padding: 2px;
        background: transparent;
        border: 0;
        border-radius: 3px;
        color: var(--vs-muted);
    }

    .tab-close:hover {
        background: #4a4a4a;
        color: #fff;
    }

    .addtab {
        display: grid;
        place-items: center;
        width: 36px;
        background: transparent;
        border: 0;
        color: var(--vs-muted);
    }

    .addtab:hover {
        color: #fff;
    }

    .content {
        flex: 1;
        min-height: 0;
        background: var(--vs-bg);
    }

    .qtab {
        display: flex;
        flex-direction: column;
        height: 100%;
    }

    .toolbar {
        display: flex;
        flex: none;
        align-items: center;
        gap: 12px;
        padding: 4px 10px;
        border-bottom: 1px solid var(--vs-border);
        font-size: 12px;
    }

    .run {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 3px 12px;
        background: var(--accent);
        border: 0;
        border-radius: 3px;
        color: var(--ink);
        font-weight: 600;
    }

    .run:disabled {
        opacity: 0.6;
    }

    .editor {
        flex: none;
        min-height: 0;
    }

    .divider {
        flex: none;
        height: 5px;
        background: var(--vs-border);
        cursor: row-resize;
    }

    .divider:hover {
        background: var(--accent-2);
    }

    .output {
        display: flex;
        flex: 1;
        flex-direction: column;
        min-height: 0;
    }

    .out-tabs {
        display: flex;
        flex: none;
        align-items: center;
        gap: 4px;
        padding: 0 8px;
        background: var(--vs-bg);
        border-bottom: 1px solid var(--vs-border);
    }

    .out-tabs > button {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px 8px;
        background: transparent;
        border: 0;
        border-bottom: 1px solid transparent;
        color: var(--vs-muted);
        font-size: 11px;
        letter-spacing: 0.04em;
    }

    .out-tabs > button.on {
        color: #fff;
        border-bottom-color: var(--accent);
    }

    .info {
        margin-left: 10px;
        font-size: 12px;
    }

    .csv {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        margin-left: auto;
        padding: 3px 8px !important;
        border-radius: 3px;
        background: #3c3c3c !important;
        color: var(--vs-fg) !important;
    }

    .out-body {
        flex: 1;
        min-height: 0;
        overflow: auto;
    }

    .empty {
        padding: 2rem;
        color: var(--vs-muted);
        text-align: center;
    }

    .errbox {
        margin: 0;
        padding: 12px 16px;
        color: #f48771;
        font: 12.5px ui-monospace, Menlo, Consolas, monospace;
        white-space: pre-wrap;
    }

    .log {
        padding: 8px 14px;
        font: 12.5px ui-monospace, Menlo, Consolas, monospace;
    }

    .log div {
        padding: 2px 0;
    }

    .status {
        display: flex;
        align-items: center;
        gap: 14px;
        padding: 0 10px;
        background: var(--vs-status);
        color: var(--ink);
        font-size: 12px;
        white-space: nowrap;
        overflow: hidden;
    }

    .status .dot {
        width: 8px;
        height: 8px;
        background: #1f6f43;
        border-radius: 50%;
    }

    .status .msg {
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .status .msg.bad {
        color: #5a0f0f;
        font-weight: 700;
    }
</style>