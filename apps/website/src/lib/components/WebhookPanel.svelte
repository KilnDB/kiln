<script lang="ts">
    import { onMount } from "svelte";
    import { ArrowRight, BellRing, Check, Plug, Unplug } from "lucide-svelte";
    import { confirmDialog } from "../../lib/confirm.svelte";
    import { api, errMsg } from "../../lib/api";

    let { dbId }: { dbId: string } = $props();

    let preview = $state<string | null>(null);
    let loaded = $state(false);
    let url = $state("");
    let busy = $state("");
    let error = $state("");
    let message = $state("");

    async function load() {
        try {
            const r = await api<{ webhook: { preview: string } | null }>(`/db/${dbId}/webhook`);
            preview = r.webhook?.preview ?? null;
        } catch (e) {
            error = errMsg(e);
        } finally {
            loaded = true;
        }
    }

    onMount(load);

    async function save() {
        busy = "save";
        error = "";
        message = "";
        try {
            const r = await api<{ webhook: { preview: string } }>(`/db/${dbId}/webhook`, {
                method: "POST",
                json: { url },
            });
            preview = r.webhook.preview;
            url = "";
            message = "Connected. A test message was sent to your channel.";
        } catch (e) {
            error = errMsg(e);
        } finally {
            busy = "";
        }
    }

    async function test() {
        busy = "test";
        error = "";
        message = "";
        try {
            await api(`/db/${dbId}/webhook/test`, { method: "POST" });
            message = "Test message sent.";
        } catch (e) {
            error = errMsg(e);
            await load();
        } finally {
            busy = "";
        }
    }

    async function remove() {
        const ok = await confirmDialog({
            title: "Remove the Discord webhook?",
            message: "This database stops posting to that channel.",
            confirmLabel: "Remove",
            danger: true,
        });
        if (!ok) return;

        busy = "remove";
        error = "";
        message = "";
        try {
            await api(`/db/${dbId}/webhook`, { method: "DELETE" });
            preview = null;
        } catch (e) {
            error = errMsg(e);
        } finally {
            busy = "";
        }
    }
</script>

<section class="panel">
    <h2>Discord webhook</h2>
    <p class="note">
        Get an embed in your own Discord channel when this database is started, paused, restarted, renamed or
        deleted, and when people join, leave or get promoted. Passwords, connection strings and invite links are
        never sent.
    </p>

    {#if error}<div class="alert">{error}</div>{/if}
    {#if message}
        <p class="ok"><Check size={15} /> {message}</p>
    {/if}

    {#if loaded && preview}
        <div class="kv" style="grid-template-columns: 110px 1fr auto">
            <span>Webhook</span>
            <code>{preview}</code>
            <span class="row">
                <button class="btn ghost sm" disabled={!!busy} onclick={test}>
                    <BellRing size={14} /> {busy === "test" ? "Sending…" : "Send test"}
                </button>
                <button class="btn danger sm" disabled={!!busy} onclick={remove}>
                    <Unplug size={14} /> {busy === "remove" ? "Removing…" : "Disconnect"}
                </button>
            </span>
        </div>
        <p class="note" style="margin-top: 0.75rem">To change it, disconnect it and add the new one.</p>
    {:else if loaded}
        <p class="note steps">
            In Discord:
            <strong>Server Settings</strong>
            <ArrowRight size={14} />
            <strong>Integrations</strong>
            <ArrowRight size={14} />
            <strong>Webhooks</strong>
            <ArrowRight size={14} />
            <strong>New Webhook</strong>, pick a channel, then <strong>Copy Webhook URL</strong> and paste it
            here.
        </p>
        <div class="row">
            <label class="field">
                <span>Webhook URL</span>
                <input
                    type="password"
                    bind:value={url}
                    placeholder="https://discord.com/api/webhooks/…"
                    autocomplete="off"
                    spellcheck="false"
                />
            </label>
            <button class="btn" disabled={!!busy || !url.trim()} onclick={save}>
                <Plug size={16} /> {busy === "save" ? "Checking…" : "Connect"}
            </button>
        </div>
    {/if}
</section>

<style>
    .ok {
        display: flex;
        align-items: center;
        gap: 0.4rem;
        margin: 0 0 0.75rem;
        color: #8fd694;
        font-size: 0.9rem;
    }

    .steps :global(svg) {
        display: inline-block;
        vertical-align: -2px;
        margin: 0 0.15rem;
        color: var(--muted);
    }
</style>