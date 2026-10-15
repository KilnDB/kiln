<script lang="ts" generics="T extends string">
    import { Check, ChevronDown } from "lucide-svelte";

    let {
        options,
        value = $bindable(),
        label = "Select",
    }: {
        options: { value: T; label: string }[];
        value: T;
        label?: string;
    } = $props();

    let open = $state(false);
    let active = $state(0);
    let root = $state<HTMLDivElement>();

    let selected = $derived(options.find((o) => o.value === value));

    function toggle() {
        open = !open;
        if (open) active = Math.max(0, options.findIndex((o) => o.value === value));
    }

    function pick(i: number) {
        value = options[i]!.value;
        open = false;
    }

    function onKey(e: KeyboardEvent) {
        if (!open) {
            if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
                e.preventDefault();
                toggle();
            }
            return;
        }
        if (e.key === "ArrowDown") {
            e.preventDefault();
            active = (active + 1) % options.length;
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            active = (active - 1 + options.length) % options.length;
        } else if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            pick(active);
        } else if (e.key === "Escape" || e.key === "Tab") {
            open = false;
        }
    }

    function onWindowClick(e: MouseEvent) {
        if (open && root && !root.contains(e.target as Node)) open = false;
    }
</script>

<svelte:window onclick={onWindowClick} />

<div class="select" bind:this={root}>
    <button
        type="button"
        class="trigger"
        class:open
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        onclick={toggle}
        onkeydown={onKey}
    >
        <span>{selected?.label ?? ""}</span>
        <ChevronDown size={18} />
    </button>

    {#if open}
        <ul role="listbox">
            {#each options as o, i (o.value)}
                <li
                    role="option"
                    aria-selected={o.value === value}
                    class:active={i === active}
                    class:chosen={o.value === value}
                    onmouseenter={() => (active = i)}
                    onmousedown={(e) => {
                        e.preventDefault();
                        pick(i);
                    }}
                >
                    {o.label}
                    {#if o.value === value}<Check size={16} />{/if}
                </li>
            {/each}
        </ul>
    {/if}
</div>

<style>
    .select {
        position: relative;
        min-width: 190px;
    }

    .trigger {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        width: 100%;
        padding: 0.6rem 0.9rem;
        border: 2px solid var(--line);
        border-radius: 14px;
        background: var(--bg);
        color: var(--fg);
        font: inherit;
        cursor: pointer;
        transition: border-color 0.15s;
    }

    .trigger:hover,
    .trigger:focus-visible,
    .trigger.open {
        border-color: var(--accent);
        outline: none;
    }

    .trigger :global(svg) {
        color: var(--muted);
        transition: transform 0.15s;
    }

    .trigger.open :global(svg) {
        transform: rotate(180deg);
    }

    ul {
        position: absolute;
        top: calc(100% + 6px);
        left: 0;
        right: 0;
        z-index: 20;
        margin: 0;
        padding: 0.35rem;
        list-style: none;
        border: 2px solid var(--line);
        border-radius: 16px;
        background: var(--card);
        box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45);
    }

    li {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
        padding: 0.5rem 0.75rem;
        border-radius: 10px;
        cursor: pointer;
    }

    li.active {
        background: rgba(240, 198, 133, 0.14);
    }

    li.chosen {
        color: var(--accent);
        font-weight: 600;
    }
</style>