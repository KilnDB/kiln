<script lang="ts">
    import { onMount } from "svelte";
    import { goto } from "$app/navigation";
    import {
        ArrowLeft,
        Check,
        Copy,
        Eye,
        EyeOff,
        LogOut,
        Pause,
        Play,
        RotateCw,
        Terminal,
        Trash2,
        Table2,
    } from "lucide-svelte";
    import SharingPanel from "#lib/components/dashboard/panels/SharingPanel.svelte";
        import WebhookPanel from "./WebhookPanel.svelte";
    import { confirmDialog } from "#lib/confirm.svelte.js";
    import { api, copyText, errMsg, fmtDate, type Db, type DbType } from "#lib/api.js";
    import OriginsPanel from "#lib/components/dashboard/panels/OriginsPanel.svelte";
    import DatabaseKeysPanel from "#lib/components/dashboard/database/DatabaseKeysPanel.svelte";

    let {
        id,
        apiBase,
        routeBase,
        backLabel,
    }: { id: string; apiBase: string; routeBase: string; backLabel: string } = $props();

    let db = $state<Db | null>(null);
    let owner = $state<{ id: string; username: string } | null>(null);
    let error = $state("");
    let busy = $state("");
    let revealed = $state(false);
    let copied = $state("");

    let newName = $state("");
    let newId = $state("");
    let saving = $state(false);

    let qInput = $state("");
    let running = $state(false);
    let queryError = $state("");
    let result = $state<any>(null);

    let role = $derived(db?.role ?? null);
    let isOwner = $derived(role === null || role === "owner");
    let canEdit = $derived(role === null || role === "owner" || role === "manager");
    let canShare = $derived(apiBase === "/db" && (role === "owner" || role === "manager"));

    let canWebhook = $derived(apiBase === "/db" && role === "owner");

    let rows = $derived<Record<string, unknown>[] | null>(
        Array.isArray(result?.rows) && result.rows.length ? result.rows : null,
    );
    let columns = $derived(rows ? Object.keys(rows[0]!) : []);

    const placeholder = (type: DbType) =>
        type === "redis"
            ? "PING"
            : type === "mongo"
              ? '{\n  "collection": "users",\n  "op": "find",\n  "filter": {},\n  "limit": 20\n}'
              : "SELECT 1;";

    function setDb(d: Db) {
        db = d;
        newName = d.name;
        newId = d.id;
        if (!qInput) qInput = placeholder(d.type);
    }

    onMount(async () => {
        try {
            const r = await api<{ database: Db; owner?: { id: string; username: string } | null }>(
                `${apiBase}/${id}`,
            );
            owner = r.owner ?? null;
            setDb(r.database);
        } catch (e) {
            error = errMsg(e);
        }
    });

    async function copy(label: string, text: string) {
        if (await copyText(text)) {
            copied = label;
            setTimeout(() => (copied = copied === label ? "" : copied), 1500);
        }
    }

    function masked(d: Db) {
        const c = d.connection ?? "";
        return revealed || !d.password ? c : c.replace(d.password, "••••••••");
    }

    async function control(action: "start" | "pause" | "restart") {
        if (!db) return;
        busy = action;
        error = "";
        try {
            const r = await api<{ status: string }>(`${apiBase}/${db.id}/${action}`, { method: "POST" });
            db.status = r.status;
        } catch (e) {
            error = errMsg(e);
        } finally {
            busy = "";
        }
    }

    async function save() {
        if (!db) return;
        const json: Record<string, string> = {};
        if (newName.trim() !== db.name) json.name = newName.trim();
        if (newId.trim().toLowerCase() !== db.id) json.id = newId.trim().toLowerCase();
        if (!Object.keys(json).length) return;

        saving = true;
        error = "";
        try {
            const r = await api<{ database: Db }>(`${apiBase}/${db.id}/edit`, { method: "PATCH", json });
            setDb({ ...r.database, role: db.role });
            await goto(`${routeBase}/${r.database.id}`, { replaceState: true });
        } catch (e) {
            error = errMsg(e);
        } finally {
            saving = false;
        }
    }

    async function remove() {
        if (!db) return;
        const target = db;
        const ok = await confirmDialog({
            title: `Delete "${target.name}"?`,
            message: owner && !target.role
                ? `This permanently destroys @${owner.username}'s database and all of its data.`
                : "This removes the container and all of its data for good, and everyone it's shared with loses access.",
            confirmLabel: "Delete database",
            danger: true,
        });
        if (!ok) return;

        busy = "delete";
        try {
            await api(`${apiBase}/${target.id}/delete`, { method: "DELETE" });
            await goto(routeBase);
        } catch (e) {
            error = errMsg(e);
            busy = "";
        }
    }

    async function leave() {
        if (!db) return;
        const target = db;
        const ok = await confirmDialog({
            title: `Leave "${target.name}"?`,
            message: "You'll lose access to it. You'd need a new invite link to get back in.",
            confirmLabel: "Leave",
            danger: true,
        });
        if (!ok) return;

        busy = "leave";
        try {
            await api(`/db/${target.id}/members/me`, { method: "DELETE" });
            await goto(routeBase);
        } catch (e) {
            error = errMsg(e);
            busy = "";
        }
    }

    function tokenize(input: string): string[] {
        const out: string[] = [];
        for (const m of input.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)) {
            out.push(m[1] ?? m[2] ?? m[3] ?? "");
        }
        return out;
    }

    async function runQuery() {
        if (!db) return;

        let json: unknown;
        try {
            if (db.type === "redis") json = { command: tokenize(qInput) };
            else if (db.type === "mongo") json = JSON.parse(qInput);
            else json = { sql: qInput };
        } catch {
            queryError = "That isn't valid JSON";
            return;
        }

        running = true;
        queryError = "";
        result = null;
        try {
            result = await api(`${apiBase}/${db.id}/query`, { method: "POST", json });
        } catch (e) {
            queryError = errMsg(e);
        } finally {
            running = false;
        }
    }

    function onKey(e: KeyboardEvent) {
        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") runQuery();
    }

    const cell = (v: unknown) =>
        v === null || v === undefined ? "NULL" : typeof v === "object" ? JSON.stringify(v) : String(v);
</script>

<a class="back" href={routeBase}><ArrowLeft size={16} /> {backLabel}</a>

{#if error}<div class="alert">{error}</div>{/if}

{#if !db}
    {#if !error}<p class="empty">Loading…</p>{/if}
{:else}
    <div class="page-head">
        <div>
            <h1>{db.name}</h1>
            <p class="sub">{db.type} · {db.id} · created {fmtDate(db.created_at)}</p>
            {#if db.role && db.role !== "owner"}
                <p class="sub">Shared with you by @{owner?.username} · you're a {db.role}</p>
            {:else if !db.role && owner}
                <p class="sub">
                    Owned by <a class="owner" href={`/dashboard/admin/users/${owner.id}`}>@{owner.username}</a>
                    · user id {owner.id}
                </p>
            {/if}
        </div>
        <div class="row">
            {#if db.type === "postgres" || db.type === "sqlite"}
                <a class="btn sm" href={apiBase === "/db" ? `/studio/${db.id}` : `/studio/admin/${db.id}`}>
                    <Table2 size={16} /> Studio
                </a>
            {/if}
            {#if db.type === "clickhouse"}
                <p class="note">
                    ClickHouse is reached over HTTP. Most client libraries (clickhouse-js, clickhouse-connect) use this address.
                </p>
            {/if}
            <span class="badge {db.status}">{db.status}</span>
            {#if db.status === "running"}
                <button class="btn ghost sm" disabled={!!busy} onclick={() => control("pause")}>
                    <Pause size={16} /> {busy === "pause" ? "Pausing…" : "Pause"}
                </button>
                <button class="btn ghost sm" disabled={!!busy} onclick={() => control("restart")}>
                    <RotateCw size={16} /> {busy === "restart" ? "Restarting…" : "Restart"}
                </button>
            {:else}
                <button class="btn sm" disabled={!!busy} onclick={() => control("start")}>
                    <Play size={16} /> {busy === "start" ? "Starting…" : "Start"}
                </button>
            {/if}
        </div>
    </div>

    <section class="panel">
        <h2>Connection</h2>
        {#if db.type !== "sqlite"}
            <div class="kv">
                <span>Username</span>
                <code>{db.username}</code>
                <button class="btn ghost sm" onclick={() => copy("user", db!.username ?? "")}>
                    {#if copied === "user"}<Check size={15} />{:else}<Copy size={15} />{/if}
                </button>
            </div>
            <div class="kv">
                <span>Password</span>
                <code>{revealed ? db.password : "••••••••••••"}</code>
                <span class="row">
                    <button class="btn ghost sm" onclick={() => (revealed = !revealed)} aria-label="Toggle password">
                        {#if revealed}<EyeOff size={15} />{:else}<Eye size={15} />{/if}
                    </button>
                    <button class="btn ghost sm" onclick={() => copy("pass", db!.password ?? "")}>
                        {#if copied === "pass"}<Check size={15} />{:else}<Copy size={15} />{/if}
                    </button>
                </span>
            </div>
        {/if}
        <div class="kv">
            <span>Port</span>
            <code>{db.port}</code>
            <span></span>
        </div>
        <div class="kv">
            <span>Connection</span>
            <code>{masked(db)}</code>
            <button class="btn ghost sm" onclick={() => copy("conn", db!.connection ?? "")}>
                {#if copied === "conn"}<Check size={15} />{:else}<Copy size={15} />{/if}
            </button>
        </div>
        {#if db.type === "sqlite"}
            <p class="note">SQLite (libSQL) is only reachable from the server for now, use the console below.</p>
        {/if}
    </section>

    <section class="panel">
        <h2>Console</h2>
        {#if db.status !== "running"}
            <p>Start the database to run queries.</p>
        {:else}
            <p class="note">
                {#if db.type === "redis"}
                    One command, like <code>SET greeting hello</code>.
                {:else if db.type === "mongo"}
                    JSON body: <code>collection</code>, <code>op</code> and its fields.
                {:else}
                    SQL runs against the <code>kiln</code> database.
                {/if}
                Ctrl/⌘+Enter to run.
            </p>
            <textarea bind:value={qInput} onkeydown={onKey} spellcheck="false"></textarea>
            <div class="row" style="margin-top: 0.75rem">
                <button class="btn" disabled={running || !qInput.trim()} onclick={runQuery}>
                    <Terminal size={16} /> {running ? "Running…" : "Run"}
                </button>
            </div>

            {#if queryError}<div class="alert" style="margin-top: 1rem">{queryError}</div>{/if}

            {#if result}
                {#if rows}
                    <p class="note" style="margin: 1rem 0 0">
                        {result.count} row{result.count === 1 ? "" : "s"}{result.truncated ? " (truncated)" : ""}
                    </p>
                    <div class="table-scroll">
                        <table>
                            <thead>
                                <tr>{#each columns as c}<th>{c}</th>{/each}</tr>
                            </thead>
                            <tbody>
                                {#each rows as r}
                                    <tr>{#each columns as c}<td>{cell(r[c])}</td>{/each}</tr>
                                {/each}
                            </tbody>
                        </table>
                    </div>
                {:else}
                    <pre class="code" style="margin-top: 1rem">{JSON.stringify(result, null, 2)}</pre>
                {/if}
            {/if}
        {/if}
    </section>

    {#if canEdit}
        <section class="panel">
            <h2>Settings</h2>
            <div class="row">
                <label class="field">
                    <span>Name</span>
                    <input bind:value={newName} maxlength="40" />
                </label>
                <label class="field">
                    <span>ID (3-32 chars: a-z, 0-9, -)</span>
                    <input bind:value={newId} maxlength="32" />
                </label>
                <button class="btn" disabled={saving} onclick={save}>{saving ? "Saving…" : "Save"}</button>
            </div>
        </section>
    {/if}

    {#if canShare}
        <SharingPanel dbId={db.id} role={db.role ?? "owner"} />
        {#if canWebhook}
            <WebhookPanel dbId={db.id} />
            <OriginsPanel dbId={db.id} />
            <DatabaseKeysPanel dbId={db.id} />
        {/if}
    {/if}

    <section class="panel">
        {#if isOwner}
            <h2>Danger zone</h2>
            <p>Deleting removes the container and its data for good.</p>
            <button class="btn danger" disabled={!!busy} onclick={remove}>
                <Trash2 size={16} /> {busy === "delete" ? "Deleting…" : "Delete database"}
            </button>
        {:else}
            <h2>Leave</h2>
            <p>You'll lose access to this database. You'd need a new invite link to get back in.</p>
            <button class="btn danger" disabled={!!busy} onclick={leave}>
                <LogOut size={16} /> {busy === "leave" ? "Leaving…" : "Leave database"}
            </button>
        {/if}
    </section>
{/if}

<style>
    .owner {
        color: var(--accent);
    }
</style>