<script lang="ts">
    import { Check } from "lucide-svelte";

    let { steps, current }: { steps: string[]; current: number } = $props();
</script>

<ol class="dots" aria-label="Progress">
    {#each steps as label, i}
        <li class:done={i < current} class:on={i === current} aria-current={i === current ? "step" : undefined}>
            <span class="dot">
                {#if i < current}<Check size={14} />{:else}{i + 1}{/if}
            </span>
            <span class="label">{label}</span>
        </li>
        {#if i < steps.length - 1}
            <li class="bar" class:filled={i < current} aria-hidden="true"></li>
        {/if}
    {/each}
</ol>

<style>
    .dots {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        margin: 0;
        padding: 0;
        list-style: none;
    }

    li:not(.bar) {
        display: flex;
        align-items: center;
        gap: 0.55rem;
        color: var(--muted);
        font-weight: 600;
    }

    .dot {
        display: grid;
        place-items: center;
        width: 28px;
        height: 28px;
        border: 2px solid var(--line);
        border-radius: 50%;
        font-size: 0.85rem;
        transition: background 0.3s, border-color 0.3s, color 0.3s;
    }

    .on {
        color: var(--fg);
    }

    .on .dot {
        border-color: var(--accent);
        color: var(--accent);
    }

    .done .dot {
        border-color: var(--accent);
        background: var(--accent);
        color: var(--ink, #1a1a1a);
    }

    .bar {
        flex: 1;
        min-width: 24px;
        height: 2px;
        background: var(--line);
        transition: background 0.4s;
    }

    .bar.filled {
        background: var(--accent);
    }

    @media (max-width: 520px) {
        .label {
            display: none;
        }
    }
</style>
