<script lang="ts">
    import { onMount } from "svelte";
    import { Check, Copy, KeyRound } from "lucide-svelte";
    import { API } from "#lib/auth.svelte.ts";
    import { api, copyText, errMsg, type ApiKeyInfo, type ScopeInfo } from "#lib/api.ts";
    import { confirmDialog } from "#lib/confirm.svelte.ts";
    import CreateKeyForm from "#lib/components/dashboard/api-keys/CreateKeyForm.svelte";
    import KeyRow from "#lib/components/dashboard/api-keys/KeyRow.svelte";

    let keys = $state<ApiKeyInfo[]>([]);
    let scopes = $state<ScopeInfo[]>([]);
    let max = $state(10);
    let loaded = $state(false);
    let error = $state("");

    let fresh = $state<(ApiKeyInfo & { secret: string }) | null>(null);
    let copied = $state(false);

    async function load() {
        try {
            const r = await api<{ keys: ApiKeyInfo[]; scopes: ScopeInfo[]; max: number }>("/auth/api-keys");
            keys = r.keys;
            scopes = r.scopes;
            max = r.max;
            error = "";
        } catch (e) {
            error = errMsg(e);
        } finally {
            loaded = true;
        }
    }

    onMount(load);

    async function created(key: ApiKeyInfo & { secret: string }) {
        fresh = key;
        copied = false;
        await load();
    }

    async function revoke(k: ApiKeyInfo) {
        const ok = await confirmDialog({
            title: `Revoke "${k.name}"?`,
            message: "Anything using this key stops working straight away.",
            confirmLabel: "Revoke",
            danger: true,
        });
        if (!ok) return;

        try {
            await api(`/auth/api-keys/${k.id}`, { method: "DELETE" });
            if (fresh?.id === k.id) fresh = null;
            await load();
        } catch (e) {
            error = errMsg(e);
        }
    }

    async function copy() {
        if (fresh && (await copyText(fresh.secret))) {
            copied = true;
            setTimeout(() => (copied = false), 1500);
        }
    }

    let example = $derived.by(() => {
        if (!fresh) return "";
        const path = fresh.scopes.includes("user:dbs") ? "/db" : fresh.scopes.includes("user:apps") ? "/apps" : "/images";
        return `curl ${API}${path} -H "Authorization: Bearer ${fresh.secret}"`;
    });
</script>

<div class="page-head">
    <div>
        <h1>API keys</h1>
        <p class="sub">Use keys in scripts and tools. Each one only reaches the areas you give it.</p>
    </div>
</div>

{#if error}<div class="alert">{error}</div>{/if}

{#if fresh}
    <section class="panel fresh">
        <h2><KeyRound size={18} /> Your new key</h2>
        <p class="note">Copy it now. It's only shown once, and we can only check it afterwards, not show it again.</p>

        <div class="row">
            <pre class="code secret">{fresh.secret}</pre>
            <button class="btn sm" onclick={copy}>
                {#if copied}<Check size={15} /> Copied{:else}<Copy size={15} /> Copy{/if}
            </button>
        </div>

        <p class="note">Try it:</p>
        <pre class="code">{example}</pre>

        <button class="btn ghost sm" onclick={() => (fresh = null)}>I've saved it</button>
    </section>
{/if}

{#if loaded}
    <CreateKeyForm {scopes} full={keys.length >= max} oncreated={created} />

    <h2 class="heading">Your keys</h2>

    {#if keys.length === 0}
        <p class="note">No keys yet. Make one above.</p>
    {:else}
        <div class="list">
            {#each keys as k (k.id)}
                <KeyRow apiKey={k} onrevoke={revoke} />
            {/each}
        </div>
    {/if}

    <p class="note foot">
        Keys can't create or revoke other keys, that only works from the dashboard. A key with the wrong scope gets a
        <code>403</code> naming the scope it needs.
    </p>
{:else if !error}
    <p class="empty">Loading…</p>
{/if}

<style>
    .fresh {
        border-color: var(--accent);
    }

    .fresh h2 {
        display: flex;
        align-items: center;
        gap: 0.5rem;
    }

    .secret {
        flex: 1 1 280px;
        overflow-wrap: anywhere;
        white-space: pre-wrap;
    }

    .heading {
        margin: 2rem 0 0.9rem;
    }

    .list {
        display: grid;
        gap: 0.75rem;
    }

    .foot {
        margin-top: 1.5rem;
    }
</style>
