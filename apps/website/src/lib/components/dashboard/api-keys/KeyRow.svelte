<script lang="ts">
    import { Box, Database, Image as ImageIcon, KeyRound, Trash2, Radio } from "lucide-svelte";
    import { fmtDate, type ApiKeyInfo } from "#lib/api.ts";

    let { apiKey, onrevoke }: { apiKey: ApiKeyInfo; onrevoke: (key: ApiKeyInfo) => void } = $props();

    const ICONS: Record<string, any> = { "user:dbs": Database, "user:apps": Box, "user:cdn": ImageIcon, "user:ingests": Radio, };
</script>

<div class="row">
    <span class="ico"><KeyRound size={20} /></span>

    <div class="main">
        <div class="title">
            <strong>{apiKey.name}</strong>
            <code>{apiKey.prefix}…</code>
        </div>

        <div class="chips">
            {#each apiKey.scopes as s (s)}
                {@const Icon = ICONS[s] ?? Database}
                <span class="chip"><Icon size={13} /> {s}</span>
            {:else}
                <span class="chip none">no scopes</span>
            {/each}
        </div>

        <small>
            created {fmtDate(apiKey.created_at)} · {apiKey.last_used_at ? `last used ${fmtDate(apiKey.last_used_at)}` : "never used"}
        </small>
    </div>

    <button class="btn danger sm" onclick={() => onrevoke(apiKey)}><Trash2 size={14} /> Revoke</button>
</div>

<style>
    .row {
        display: flex;
        align-items: center;
        gap: 1rem;
        padding: 1rem 1.2rem;
        border: 1px solid var(--line);
        border-radius: 16px;
        background: var(--card);
    }

    .ico {
        display: grid;
        flex: none;
        place-items: center;
        width: 42px;
        height: 42px;
        border: 1px solid var(--line);
        border-radius: 12px;
        color: var(--accent);
    }

    .main {
        display: grid;
        flex: 1;
        gap: 0.4rem;
        min-width: 0;
    }

    .title {
        display: flex;
        align-items: baseline;
        gap: 0.6rem;
        min-width: 0;
    }

    .title strong {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    code {
        color: var(--muted);
        font-size: 0.85rem;
    }

    .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
    }

    .chip {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        padding: 0.1rem 0.65rem;
        border: 1px solid var(--line);
        border-radius: 999px;
        background: var(--hover);
        font-size: 0.8rem;
        font-weight: 600;
    }

    .chip.none {
        color: var(--muted);
    }

    small {
        color: var(--muted);
    }

    @media (max-width: 560px) {
        .row {
            flex-wrap: wrap;
        }
    }
</style>
