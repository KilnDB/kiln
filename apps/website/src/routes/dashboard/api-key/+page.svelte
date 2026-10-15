<script lang="ts">
    import { onMount } from "svelte";
    import { Check, Copy, KeyRound, RefreshCw, Trash2 } from "lucide-svelte";
    import { API } from "../../../lib/auth.svelte";
    import { confirmDialog } from "../../../lib/confirm.svelte";
    import { api, copyText, errMsg, fmtDate, type ApiKeyInfo } from "../../../lib/api";

    let info = $state<ApiKeyInfo | null | undefined>(undefined);
    let fresh = $state("");
    let error = $state("");
    let busy = $state(false);
    let copied = $state<"" | "key" | "usage">("");

    let snippet = $derived(
        `curl ${API}/db \\\n  -H "Authorization: Bearer ${fresh || "kiln_YOUR_KEY"}"`,
    );

    onMount(async () => {
        try {
            info = (await api<{ apiKey: ApiKeyInfo | null }>("/auth/api-key")).apiKey;
        } catch (e) {
            error = errMsg(e);
            info = null;
        }
    });

    async function issue(path: string) {
        busy = true;
        error = "";
        try {
            const r = await api<{ apiKey: { key: string; prefix: string; created_at: string } }>(path, {
                method: "POST",
            });
            fresh = r.apiKey.key;
            info = { prefix: r.apiKey.prefix, created_at: r.apiKey.created_at, last_used_at: null };
        } catch (e) {
            error = errMsg(e);
        } finally {
            busy = false;
        }
    }

    async function refresh() {
        const ok = await confirmDialog({
            title: "Refresh your API key?",
            message: "The current key stops working immediately. Anything using it will need the new one.",
            confirmLabel: "Refresh key",
            danger: true,
        });
        if (!ok) return;
        await issue("/auth/api-key/refresh");
    }

    async function revoke() {
        const ok = await confirmDialog({
            title: "Revoke your API key?",
            message: "Anything using it will stop working.",
            confirmLabel: "Revoke",
            danger: true,
        });
        if (!ok) return;

        busy = true;
        try {
            await api("/auth/api-key", { method: "DELETE" });
            info = null;
            fresh = "";
        } catch (e) {
            error = errMsg(e);
        } finally {
            busy = false;
        }
    }

    async function copy(kind: "key" | "usage", text: string) {
        if (await copyText(text)) {
            copied = kind;
            setTimeout(() => (copied = copied === kind ? "" : copied), 1500);
        }
    }
</script>

<div class="page-head">
    <div>
        <h1>API key</h1>
        <p class="sub">Use it from scripts and servers instead of a login session.</p>
    </div>
</div>

{#if error}<div class="alert">{error}</div>{/if}

{#if info === undefined}
    <p class="empty">Loading…</p>
{:else}
    {#if fresh}
        <section class="panel fresh">
            <h2>Your new key</h2>
            <p>Copy it now. For safety it is only shown once.</p>
            <div class="row">
                <pre class="code key">{fresh}</pre>
                <button class="btn sm" onclick={() => copy("key", fresh)}>
                    {#if copied === "key"}<Check size={15} /> Copied{:else}<Copy size={15} /> Copy{/if}
                </button>
            </div>
        </section>
    {/if}

    <section class="panel">
        <h2>Key</h2>
        {#if info}
            <div class="kv">
                <span>Key</span>
                <code>{info.prefix}…</code>
                <span></span>
            </div>
            <div class="kv">
                <span>Created</span>
                <code>{fmtDate(info.created_at)}</code>
                <span></span>
            </div>
            <div class="kv">
                <span>Last used</span>
                <code>{fmtDate(info.last_used_at)}</code>
                <span></span>
            </div>
            <div class="row" style="margin-top: 1rem">
                <button class="btn ghost" disabled={busy} onclick={refresh}>
                    <RefreshCw size={16} /> Refresh
                </button>
                <button class="btn danger" disabled={busy} onclick={revoke}>
                    <Trash2 size={16} /> Revoke
                </button>
            </div>
        {:else}
            <p>You don't have a key yet.</p>
            <button class="btn" disabled={busy} onclick={() => issue("/auth/api-key")}>
                <KeyRound size={16} /> {busy ? "Creating…" : "Create API key"}
            </button>
        {/if}
    </section>

    <section class="panel">
        <h2>Usage</h2>
        <div class="usage">
            <pre class="code">{snippet}</pre>
            <button class="btn ghost sm copy" onclick={() => copy("usage", snippet)}>
                {#if copied === "usage"}<Check size={15} /> Copied{:else}<Copy size={15} /> Copy{/if}
            </button>
        </div>
        <p class="note" style="margin-top: 0.75rem">
            The key has full access to your databases and CDN. It can't create or refresh keys.
        </p>
    </section>
{/if}

<style>
    .fresh {
        border-color: var(--accent);
    }

    .key {
        flex: 1 1 300px;
        overflow-wrap: anywhere;
        white-space: pre-wrap;
    }

    .usage {
        position: relative;
    }

    .usage .code {
        padding-right: 7rem;
    }

    .copy {
        position: absolute;
        top: 0.5rem;
        right: 0.5rem;
        background: var(--card);
    }
</style>