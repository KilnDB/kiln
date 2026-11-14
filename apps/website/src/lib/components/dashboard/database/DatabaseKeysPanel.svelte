<script lang="ts">
    import { onMount } from "svelte";
    import { Check, Copy, KeyRound, Trash2 } from "lucide-svelte";
    import { api, copyText, errMsg, fmtDate } from "#lib/api.js";
    import { confirmDialog } from "#lib/confirm.svelte.js";

    let { dbId }: { dbId: string } = $props();

    type Key = { id: string; name: string; prefix: string; created_at: string; last_used_at: string | null };

    let keys = $state<Key[]>([]);
    let loaded = $state(false);
    let name = $state("");
    let busy = $state(false);
    let error = $state("");
    let fresh = $state("");
    let copied = $state(false);

    async function load() {
        try {
            keys = (await api<{ keys: Key[] }>(`/db/${dbId}/keys`)).keys;
        } catch (e) {
            error = errMsg(e);
        } finally {
            loaded = true;
        }
    }

    onMount(load);

    async function create() {
        busy = true;
        error = "";
        try {
            const r = await api<{ key: { secret: string } }>(`/db/${dbId}/keys`, { method: "POST", json: { name } });
            fresh = r.key.secret;
            name = "";
            await load();
        } catch (e) {
            error = errMsg(e);
        } finally {
            busy = false;
        }
    }

    async function copy() {
        if (await copyText(fresh)) {
            copied = true;
            setTimeout(() => (copied = false), 1500);
        }
    }

    async function revoke(k: Key) {
        const ok = await confirmDialog({
            title: `Revoke "${k.name}"?`,
            message: "Any website using this key stops working straight away.",
            confirmLabel: "Revoke",
            danger: true,
        });
        if (!ok) return;
        try {
            await api(`/db/${dbId}/keys/${k.id}`, { method: "DELETE" });
            await load();
        } catch (e) {
            error = errMsg(e);
        }
    }
</script>

<section class="panel">
    <h2>Database keys</h2>
    <p class="note">
        A website uses a database key, not your account API key. It can only run queries on this one database, and you
        can revoke it without touching anything else. Anyone who opens the website can copy it and run any query on
        this database, so only use it where that's fine.
    </p>

    {#if error}<div class="alert">{error}</div>{/if}

    {#if fresh}
        <div class="fresh">
            <p class="note">Copy it now, it's only shown once:</p>
            <div class="row">
                <pre class="code url">{fresh}</pre>
                <button class="btn sm" onclick={copy}>
                    {#if copied}<Check size={15} /> Copied{:else}<Copy size={15} /> Copy{/if}
                </button>
            </div>
        </div>
    {/if}

    {#if loaded}
        {#each keys as k (k.id)}
            <div class="kv" style="grid-template-columns: 1fr auto">
                <span>
                    <strong>{k.name}</strong> <code>{k.prefix}…</code>
                    <span class="note">
                        created {fmtDate(k.created_at)}{k.last_used_at ? ` · used ${fmtDate(k.last_used_at)}` : " · never used"}
                    </span>
                </span>
                <button class="btn danger sm" onclick={() => revoke(k)}><Trash2 size={14} /> Revoke</button>
            </div>
        {:else}
            <p class="note">No keys yet.</p>
        {/each}

        <div class="row" style="margin-top: 1rem">
            <label class="field">
                <span>Name</span>
                <input bind:value={name} placeholder="my website" maxlength="40" />
            </label>
            <button class="btn" disabled={busy || !name.trim()} onclick={create}>
                <KeyRound size={16} /> New key
            </button>
        </div>
    {/if}
</section>

<style>
    .fresh {
        margin: 1rem 0;
        padding: 1rem;
        border: 2px solid var(--accent);
        border-radius: 16px;
    }

    .url {
        flex: 1 1 280px;
        overflow-wrap: anywhere;
        white-space: pre-wrap;
    }
</style>
