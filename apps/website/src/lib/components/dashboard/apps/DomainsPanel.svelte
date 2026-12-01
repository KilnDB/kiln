<script lang="ts">
    import { onMount } from "svelte";
    import { Check, Copy, Globe, RefreshCw, Trash2 } from "lucide-svelte";
    import { api, copyText, errMsg } from "#lib/api.ts";
    import { confirmDialog } from "#lib/confirm.svelte.ts";

    let { appId }: { appId: string } = $props();

    type Domain = {
        id: string;
        domain: string;
        status: "unverified" | "pending" | "active" | "error";
        detail: string | null;
        txt: { name: string; value: string } | null;
    };
    type Info = { enabled: boolean; target: string | null; domains: Domain[] };

    let info = $state<Info | null>(null);
    let input = $state("");
    let busy = $state(false);
    let error = $state("");
    let copied = $state("");

    const LABEL = { unverified: "Waiting for DNS", pending: "Setting up", active: "Active", error: "Problem" };

    async function load() {
        try {
            info = await api<Info>(`/apps/${appId}/domains`);
            error = "";
        } catch (e) {
            error = errMsg(e);
        }
    }

    onMount(() => {
        void load();
        const timer = setInterval(() => {
            if (!document.hidden && info?.domains.some((d) => d.status !== "active")) void load();
        }, 10_000);
        return () => clearInterval(timer);
    });

    async function add() {
        busy = true;
        error = "";
        try {
            await api(`/apps/${appId}/domains`, { method: "POST", json: { domain: input } });
            input = "";
            await load();
        } catch (e) {
            error = errMsg(e);
        } finally {
            busy = false;
        }
    }

    async function check(d: Domain) {
        try {
            await api(`/apps/${appId}/domains/${d.id}/check`, { method: "POST" });
            await load();
        } catch (e) {
            error = errMsg(e);
        }
    }

    async function remove(d: Domain) {
        const ok = await confirmDialog({
            title: `Remove ${d.domain}?`,
            message: "Visitors to that address will stop reaching your app. The app's Kiln address keeps working.",
            confirmLabel: "Remove",
            danger: true,
        });
        if (!ok) return;
        try {
            await api(`/apps/${appId}/domains/${d.id}`, { method: "DELETE" });
            await load();
        } catch (e) {
            error = errMsg(e);
        }
    }

    async function copy(text: string, key: string) {
        if (await copyText(text)) {
            copied = key;
            setTimeout(() => copied === key && (copied = ""), 1200);
        }
    }

    const isApex = (domain: string) => domain.split(".").length === 2;
</script>

{#snippet record(type: string, name: string, value: string, key: string)}
    <div class="rec">
        <span class="type">{type}</span>
        <div class="cell">
            <small>Name</small>
            <code>{name}</code>
        </div>
        <div class="cell">
            <small>Value</small>
            <code>{value}</code>
        </div>
        <button class="btn sm ghost" onclick={() => copy(value, key)}>
            {#if copied === key}<Check size={14} /> Copied{:else}<Copy size={14} /> Copy value{/if}
        </button>
    </div>
{/snippet}

<section class="panel">
    <h2>Custom domains</h2>

    {#if error}<div class="alert">{error}</div>{/if}

    {#if info && !info.enabled}
        <p class="note">Custom domains aren't enabled on this server.</p>
    {:else if info}
        <p class="note">
            Use your own domain for this app. Add it here, then create the DNS records we show at your domain's DNS
            provider.
        </p>

        {#each info.domains as d (d.id)}
            <div class="domain">
                <div class="head">
                    <Globe size={16} />
                    {#if d.status === "active"}
                        <a href={`https://${d.domain}`} target="_blank" rel="noopener">{d.domain}</a>
                    {:else}
                        <strong>{d.domain}</strong>
                    {/if}
                    <span class="badge {d.status === 'active' ? 'running' : d.status === 'error' ? 'failed' : 'paused'}">
                        {LABEL[d.status]}
                    </span>
                    <span class="spacer"></span>
                    {#if d.status !== "active" && d.status !== "error"}
                        <button class="btn sm ghost" onclick={() => check(d)}><RefreshCw size={14} /> Check now</button>
                    {/if}
                    <button class="btn danger sm" onclick={() => remove(d)}><Trash2 size={14} /> Remove</button>
                </div>

                {#if d.detail}<p class="note">{d.detail}</p>{/if}

                {#if d.status === "unverified" && d.txt}
                    <p class="note">1. Prove it's yours:</p>
                    {@render record("TXT", d.txt.name, d.txt.value, `${d.id}-txt`)}
                {/if}

                {#if d.status === "unverified" || d.status === "pending"}
                    <p class="note">{d.status === "unverified" ? "2. Point it at your app:" : "Point it at your app:"}</p>
                    {@render record("CNAME", d.domain, info.target ?? "", `${d.id}-cname`)}
                    {#if isApex(d.domain)}
                        <p class="note">
                            A root domain can't have a CNAME. Many DNS providers offer "CNAME flattening" or an "ALIAS"
                            record for this, or use a subdomain like www.{d.domain}.
                        </p>
                    {/if}
                    <p class="note">Some DNS providers want only the part before your domain (like "app") as the name.</p>
                {/if}
            </div>
        {/each}

        <div class="row" style="margin-top: 1rem">
            <label class="field">
                <span>Domain</span>
                <input bind:value={input} placeholder="app.example.com" autocomplete="off" spellcheck="false" />
            </label>
            <button class="btn" disabled={busy || !input.trim()} onclick={add}>
                <Globe size={16} /> {busy ? "Adding…" : "Add domain"}
            </button>
        </div>
    {:else if !error}
        <p class="note">Loading…</p>
    {/if}
</section>

<style>
    .domain {
        margin-top: 1rem;
        padding: 1rem;
        border: 2px solid var(--line);
        border-radius: 16px;
    }

    .head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.6rem;
    }

    .spacer {
        flex: 1;
    }

    .head a {
        color: var(--accent);
        font-weight: 600;
    }

    .rec {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.75rem 1rem;
        margin: 0.4rem 0 0.8rem;
        padding: 0.7rem 0.9rem;
        border-radius: 12px;
        background: var(--bg);
    }

    .type {
        padding: 0.15rem 0.55rem;
        border: 1px solid var(--line);
        border-radius: 6px;
        font-size: 0.8rem;
        font-weight: 700;
    }

    .cell {
        display: grid;
        flex: 1 1 200px;
        min-width: 0;
    }

    .cell small {
        color: var(--muted);
    }

    .cell code {
        overflow-wrap: anywhere;
    }
</style>
