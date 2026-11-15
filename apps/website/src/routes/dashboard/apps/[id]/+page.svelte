<script lang="ts">
    import { onMount, tick } from "svelte";
    import { page } from "$app/state";
    import { goto } from "$app/navigation";
    import { ArrowLeft, ExternalLink, Play, Plus, RefreshCw, RotateCw, Square, Trash2, X, Lock } from "lucide-svelte";
    import { confirmDialog } from "#lib/confirm.svelte.js";
    import { api, errMsg, type App } from "#lib/api.js";
    import MetricsPanel from "#lib/components/dashboard/panels/MetricsPanel.svelte";
    import DomainsPanel from "#lib/components/dashboard/apps/DomainsPanel.svelte";

    const id = page.params.id ?? "";

    let app = $state<App | null>(null);
    let error = $state("");
    let busy = $state("");
    let tab = $state<"build" | "run">("build");
    let log = $state("");
    let logEl = $state<HTMLPreElement>();

    let envKeys = $state<string[]>([]);
    let newKey = $state("");
    let newValue = $state("");
    let envNote = $state("");

    async function refresh() {
        try {
            app = (await api<{ app: App }>(`/apps/${id}`)).app;
            await loadLog();
        } catch (e) {
            error = errMsg(e);
        }
    }

    async function loadLog() {
        try {
            const r = await api<{ log: string }>(`/apps/${id}/logs?type=${tab}`);
            if (r.log !== log) {
                log = r.log;
                await tick();
                if (logEl) logEl.scrollTop = logEl.scrollHeight;
            }
        } catch {}
    }

    async function loadEnv() {
        try {
            envKeys = (await api<{ env: string[] }>(`/apps/${id}/env`)).env;
        } catch (e) {
            error = errMsg(e);
        }
    }

    let autoNote = $state("");

    async function setAuto(on: boolean) {
        autoNote = "";
        try {
            await api(`/apps/${id}`, { method: "PATCH", json: { auto_deploy: on } });
            if (app) {
                app.auto_deploy = on;
                if (on) app.hook = true;
            }
            autoNote = on ? "Every push to this branch will redeploy." : "Auto-deploy is off.";
        } catch (e) {
            error = errMsg(e);
            await refresh();
        }
    }

    onMount(() => {
        refresh();
        loadEnv();
        const timer = setInterval(refresh, 3000);
        return () => clearInterval(timer);
    });

    async function act(name: "start" | "stop" | "restart" | "deploy") {
        busy = name;
        error = "";
        try {
            await api(`/apps/${id}/${name}`, { method: "POST" });
            if (name === "deploy") tab = "build";
            await refresh();
        } catch (e) {
            error = errMsg(e);
        } finally {
            busy = "";
        }
    }

    async function setTab(next: "build" | "run") {
        tab = next;
        log = "";
        await loadLog();
    }

    async function addVar() {
        envNote = "";
        try {
            envKeys = (
                await api<{ env: string[] }>(`/apps/${id}/env`, {
                    method: "PATCH",
                    json: { set: { [newKey.trim()]: newValue } },
                })
            ).env;
            newKey = "";
            newValue = "";
            envNote = "Saved. Redeploy to apply it.";
        } catch (e) {
            error = errMsg(e);
        }
    }

    async function removeVar(key: string) {
        envNote = "";
        try {
            envKeys = (
                await api<{ env: string[] }>(`/apps/${id}/env`, { method: "PATCH", json: { remove: [key] } })
            ).env;
            envNote = "Removed. Redeploy to apply it.";
        } catch (e) {
            error = errMsg(e);
        }
    }

    async function remove() {
        if (!app) return;
        const ok = await confirmDialog({
            title: `Delete "${app.name}"?`,
            message: "This stops and removes the app, its image and its logs.",
            confirmLabel: "Delete app",
            danger: true,
        });
        if (!ok) return;

        busy = "delete";
        try {
            await api(`/apps/${id}`, { method: "DELETE" });
            await goto("/dashboard/apps");
        } catch (e) {
            error = errMsg(e);
            busy = "";
        }
    }

    const badge = (s: string) => (s === "failed" ? "banned" : s);
    let working = $derived(app?.status === "building");
</script>

<a class="back" href="/dashboard/apps"><ArrowLeft size={16} /> Apps</a>

{#if error}<div class="alert">{error}</div>{/if}

{#if !app}
    {#if !error}<p class="empty">Loading…</p>{/if}
{:else}
    <div class="page-head">
        <div>
            <h1>{app.name}</h1>
            <p class="sub">
                {#if app.private}<Lock size={13} />{/if}
                {app.repo_url.replace("https://github.com/", "")}{app.repo_ref ? ` @ ${app.repo_ref}` : ""}
            </p>
            {#if app.commit}
                <p class="sub">
                    Deployed <code>{app.commit.sha.slice(0, 7)}</code> · {app.commit.subject}
                </p>
            {/if}
        </div>
        <div class="row">
            <span class="badge {badge(app.status)}">{app.status}</span>
            <button class="btn sm" disabled={!!busy || working} onclick={() => act("deploy")}>
                <RefreshCw size={16} /> {busy === "deploy" ? "Starting…" : "Redeploy"}
            </button>
            {#if app.status === "running"}
                <button class="btn ghost sm" disabled={!!busy} onclick={() => act("restart")}>
                    <RotateCw size={16} /> Restart
                </button>
                <button class="btn ghost sm" disabled={!!busy} onclick={() => act("stop")}>
                    <Square size={16} /> Stop
                </button>
            {:else if app.status === "stopped"}
                <button class="btn ghost sm" disabled={!!busy} onclick={() => act("start")}>
                    <Play size={16} /> Start
                </button>
            {/if}
        </div>
    </div>

    {#if app.error && app.status !== "building"}
        <div class="alert">Last deploy failed: {app.error}</div>
    {/if}

    {#if app.github}
        <section class="panel">
            <h2>Auto-deploy</h2>
            <label class="switch-row">
                <input type="checkbox" checked={app.auto_deploy} onchange={(e) => setAuto(e.currentTarget.checked)} />
                Redeploy whenever I push to <code>{app.repo_ref}</code>
            </label>
            {#if autoNote}<p class="note" style="color: #8fd694">{autoNote}</p>{/if}
            <p class="note">
                Kiln gets a push notification from GitHub, builds the new commit, and swaps it in. If you push while a
                build is running, one more build is queued with the newest commit.
                {#if !app.hook}Turning this on adds a webhook to the repo, which needs admin access to it.{/if}
            </p>
        </section>
    {/if}

    <section class="panel">
        <div class="row tabs">
            <button class="btn sm" class:ghost={tab !== "build"} onclick={() => setTab("build")}>Build log</button>
            <button class="btn sm" class:ghost={tab !== "run"} onclick={() => setTab("run")}>Runtime log</button>
        </div>
        <pre class="code log" bind:this={logEl}>{log || (tab === "run" ? "No output yet." : "No build log yet.")}</pre>
    </section>

    <MetricsPanel kind="app" id={app.id} />
    <DomainsPanel appId={app.id} />

    {#if app.config}
        <section class="panel">
            <h2>Config</h2>
            <div class="kv">
                <span>Port</span>
                <code>{app.config.run?.port}</code>
                <span></span>
            </div>
            <div class="kv">
                <span>Source</span>
                <code>{app.config.build?.image ?? app.config.build?.dockerfile ?? "Dockerfile"}</code>
                <span></span>
            </div>
            <div class="kv">
                <span>Resources</span>
                <code>{app.config.resources?.memoryMb} MB · {app.config.resources?.cpus} CPU</code>
                <span></span>
            </div>
            {#if app.config.run?.command}
                <div class="kv">
                    <span>Command</span>
                    <code>{app.config.run.command.join(" ")}</code>
                    <span></span>
                </div>
            {/if}
            <p class="note" style="margin-top: 0.75rem">Read from your kiln.yml or kiln.toml on the last deploy.</p>
        </section>
    {/if}

    <section class="panel">
        <h2>Environment</h2>
        <p class="note">Values are encrypted and never shown again. They apply on the next deploy.</p>

        {#each envKeys as key (key)}
            <div class="kv" style="grid-template-columns: 1fr auto">
                <code>{key}</code>
                <button class="btn ghost sm" onclick={() => removeVar(key)} aria-label="Remove {key}">
                    <X size={14} />
                </button>
            </div>
        {/each}

        <div class="row" style="margin-top: 1rem">
            <label class="field">
                <span>Name</span>
                <input bind:value={newKey} placeholder="DISCORD_TOKEN" spellcheck="false" />
            </label>
            <label class="field">
                <span>Value</span>
                <input type="password" bind:value={newValue} autocomplete="off" spellcheck="false" />
            </label>
            <button class="btn" disabled={!newKey.trim() || !newValue} onclick={addVar}>
                <Plus size={16} /> Add
            </button>
        </div>
        {#if envNote}<p class="note" style="color: #8fd694">{envNote}</p>{/if}
    </section>

    <section class="panel">
        <h2>Danger zone</h2>
        <p>Deleting stops the app and removes its image and logs.</p>
        <button class="btn danger" disabled={!!busy} onclick={remove}>
            <Trash2 size={16} /> {busy === "delete" ? "Deleting…" : "Delete app"}
        </button>
    </section>
{/if}

<style>
    .live {
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;
        color: var(--accent);
    }

    .tabs {
        margin-bottom: 0.75rem;
    }

    .log {
        max-height: 420px;
        overflow: auto;
        font-size: 0.82rem;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
    }

    .switch-row {
        display: flex;
        align-items: center;
        gap: 0.6rem;
        cursor: pointer;
    }

    .switch-row input {
        width: auto;
    }
</style>