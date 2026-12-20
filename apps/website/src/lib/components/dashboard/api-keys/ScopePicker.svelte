<script lang="ts">
    import { Box, Check, Database, Image as ImageIcon, Radio } from "lucide-svelte";
    import type { ScopeInfo } from "#lib/api.ts";

    let { scopes, selected = $bindable<string[]>([]) }: { scopes: ScopeInfo[]; selected?: string[] } = $props();

    const ICONS: Record<string, any> = { "user:dbs": Database, "user:apps": Box, "user:cdn": ImageIcon, "user:ingests": Radio };

    let all = $derived(scopes.length > 0 && selected.length === scopes.length);

    function toggleAll() {
        selected = all ? [] : scopes.map((s) => s.id);
    }
</script>

<div class="head">
    <strong>Scopes</strong>
    <button type="button" class="link" onclick={toggleAll}>{all ? "Clear all" : "Select all"}</button>
</div>

<div class="grid" role="group" aria-label="Scopes">
    {#each scopes as s (s.id)}
        {@const Icon = ICONS[s.id] ?? Database}
        <label class="card" class:on={selected.includes(s.id)}>
            <input type="checkbox" value={s.id} bind:group={selected} />
            <span class="ico"><Icon size={20} /></span>
            <span class="text">
                <strong>{s.label}</strong>
                <code>{s.id}</code>
                <small>{s.description}</small>
            </span>
            <span class="tick">{#if selected.includes(s.id)}<Check size={14} />{/if}</span>
        </label>
    {/each}
</div>

<style>
    .head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 0.6rem;
    }

    .link {
        border: 0;
        background: none;
        color: var(--accent);
        font: inherit;
        font-size: 0.9rem;
        cursor: pointer;
    }

    .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
        gap: 0.75rem;
    }

    .card {
        position: relative;
        display: flex;
        align-items: flex-start;
        gap: 0.8rem;
        padding: 0.9rem 1rem;
        border: 2px solid var(--line);
        border-radius: 14px;
        cursor: pointer;
        transition: border-color 0.2s, background 0.2s;
    }

    .card:hover {
        border-color: var(--accent-2);
    }

    .card.on {
        border-color: var(--accent);
        background: rgba(240, 198, 133, 0.08);
    }

    input {
        position: absolute;
        opacity: 0;
        pointer-events: none;
    }

    .card:has(input:focus-visible) {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
    }

    .ico {
        display: grid;
        flex: none;
        place-items: center;
        width: 38px;
        height: 38px;
        border: 1px solid var(--line);
        border-radius: 10px;
        color: var(--accent);
    }

    .text {
        display: grid;
        flex: 1;
        gap: 0.15rem;
        min-width: 0;
    }

    code {
        justify-self: start;
        padding: 0 0.4rem;
        border-radius: 6px;
        background: var(--hover);
        font-size: 0.8rem;
    }

    small {
        color: var(--muted);
    }

    .tick {
        display: grid;
        flex: none;
        place-items: center;
        width: 22px;
        height: 22px;
        border: 2px solid var(--line);
        border-radius: 50%;
    }

    .on .tick {
        border-color: var(--accent);
        background: var(--accent);
        color: var(--ink);
    }
</style>
