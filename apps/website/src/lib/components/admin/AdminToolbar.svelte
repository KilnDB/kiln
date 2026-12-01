<script lang="ts">
    import type { Snippet } from "svelte";
    import { LayoutGrid, List, Search } from "lucide-svelte";
    import { adminLayout, setAdminLayout } from "#lib/adminLayout.svelte.ts";

    let {
        search = $bindable(""),
        placeholder = "Search",
        children,
    }: { search?: string; placeholder?: string; children?: Snippet } = $props();
</script>

<div class="toolbar">
    <label class="search">
        <Search size={16} />
        <input bind:value={search} {placeholder} spellcheck="false" autocomplete="off" />
    </label>

    {@render children?.()}

    <div class="toggle" role="group" aria-label="Layout">
        <button
            type="button"
            class:on={adminLayout.value === "grid"}
            title="Grid"
            aria-pressed={adminLayout.value === "grid"}
            onclick={() => setAdminLayout("grid")}
        >
            <LayoutGrid size={17} />
        </button>
        <button
            type="button"
            class:on={adminLayout.value === "list"}
            title="List"
            aria-pressed={adminLayout.value === "list"}
            onclick={() => setAdminLayout("list")}
        >
            <List size={17} />
        </button>
    </div>
</div>

<style>
    .toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.75rem;
        margin-bottom: 1.25rem;
    }

    .search {
        position: relative;
        flex: 1 1 260px;
        max-width: 440px;
    }

    .search :global(svg) {
        position: absolute;
        top: 50%;
        left: 0.9rem;
        color: var(--muted);
        transform: translateY(-50%);
    }

    .search input {
        width: 100%;
        padding-left: 2.5rem;
    }

    .toggle {
        display: inline-flex;
        margin-left: auto;
        padding: 0.2rem;
        border: 1px solid var(--line);
        border-radius: 12px;
        background: var(--card);
    }

    .toggle button {
        display: grid;
        place-items: center;
        width: 34px;
        height: 32px;
        border: 0;
        border-radius: 9px;
        background: transparent;
        color: var(--muted);
        cursor: pointer;
        transition: background 0.15s, color 0.15s;
    }

    .toggle button:hover {
        color: var(--fg);
    }

    .toggle button.on {
        background: var(--hover-2);
        color: var(--accent);
    }
</style>
