<script lang="ts">
    import { onMount } from "svelte";
    import { api, errMsg, type ApiKeyInfo } from "#lib/api.ts";
    import EmbedCode from "#lib/components/dashboard/streaming/EmbedCode.svelte";
    import IngestStatus from "#lib/components/dashboard/streaming/IngestStatus.svelte";
    import ObsSettings from "#lib/components/dashboard/streaming/ObsSettings.svelte";
    import StreamKeys from "#lib/components/dashboard/streaming/StreamKeys.svelte";

    type Ingest = { id: string; url: string };

    let ingest = $state<Ingest | null>(null);
    let keys = $state<ApiKeyInfo[]>([]);
    let fresh = $state<string | null>(null);
    let error = $state("");

    const isStreamKey = (k: ApiKeyInfo) => k.scopes.length === 1 && k.scopes[0] === "user:ingests";

    async function load() {
        try {
            const [i, k] = await Promise.all([
                api<{ ingest: Ingest }>("/ingest"),
                api<{ keys: ApiKeyInfo[] }>("/auth/api-keys"),
            ]);
            ingest = i.ingest;
            keys = k.keys.filter(isStreamKey);
            error = "";
        } catch (e) {
            error = errMsg(e);
        }
    }

    onMount(load);
</script>

<div class="page-head">
    <div>
        <h1>Streaming</h1>
        <p class="sub">Go live with OBS and show it anywhere with the player. Every account has one stream.</p>
    </div>
</div>

{#if error}<div class="alert">{error}</div>{/if}

{#if ingest}
    <IngestStatus id={ingest.id} />
    <StreamKeys {keys} oncreated={(secret) => (fresh = secret)} onchange={load} />
    <ObsSettings url={ingest.url} secret={fresh} hasKey={keys.length > 0} />
    <EmbedCode id={ingest.id} />
{:else if !error}
    <p class="empty">Loading…</p>
{/if}
