<script lang="ts">
    import { untrack } from "svelte";

    let {
        label,
        value,
        icon: Icon,
        hint = "",
        ring = null,
    }: {
        label: string;
        value: number | null;
        icon: any;
        hint?: string;
        ring?: { value: number; max: number } | null;
    } = $props();

    let shown = $state(0);

    $effect(() => {
        const target = value ?? 0;
        if (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches) {
            shown = target;
            return;
        }

        const from = untrack(() => shown);
        const began = performance.now();
        let frame = 0;

        const step = (now: number) => {
            const t = Math.min(1, (now - began) / 800);
            shown = Math.round(from + (target - from) * (1 - (1 - t) ** 3));
            if (t < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);

        return () => cancelAnimationFrame(frame);
    });

    const CIRC = 2 * Math.PI * 22;
    let dash = $derived(ring ? CIRC * Math.min(1, ring.value / ring.max) : 0);
</script>

<div class="card stat">
    <span class="icon"><Icon size={20} /></span>

    <div class="text">
        <span class="label">{label}</span>
        <strong>{value === null ? "-" : shown.toLocaleString()}</strong>
        {#if hint}<small>{hint}</small>{/if}
    </div>
</div>

<style>
    .stat {
        display: flex;
        align-items: center;
        gap: 1rem;
    }

    .icon {
        display: grid;
        flex: none;
        place-items: center;
        width: 44px;
        height: 44px;
        border-radius: 12px;
        background: var(--hover);
        color: var(--accent);
    }

    .text {
        display: grid;
        flex: 1;
        min-width: 0;
    }

    .label {
        color: var(--muted);
        font-size: 0.85rem;
        font-weight: 600;
    }

    strong {
        font-family: var(--font-display);
        font-size: 2.4rem;
        font-weight: 400;
        line-height: 1.05;
    }

    small {
        color: var(--muted);
    }
</style>
