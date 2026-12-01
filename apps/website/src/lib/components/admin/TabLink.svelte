<script lang="ts">
    import type { Snippet } from "svelte";
    import { page } from "$app/state";

    let {
        title,
        href,
        icon: Icon,
        exact = false,
        active,
        onclick,
        trailing,
    }: {
        title: string;
        href?: string;
        icon: any;
        exact?: boolean;
        active?: boolean;
        onclick?: () => void;
        trailing?: Snippet;
    } = $props();

    let on = $derived(
        active ?? (!!href && (exact ? page.url.pathname === href : page.url.pathname.startsWith(href))),
    );
</script>

{#if href}
    <a class="tab" class:on {href} {onclick} aria-current={on ? "page" : undefined}>
        <Icon size={19} />
        <span>{title}</span>
        {@render trailing?.()}
    </a>
{:else}
    <button class="tab" class:on type="button" {onclick}>
        <Icon size={19} />
        <span>{title}</span>
        {@render trailing?.()}
    </button>
{/if}

<style>
    .tab {
        display: flex;
        align-items: center;
        gap: 0.8rem;
        width: 100%;
        padding: 0.7rem 0.9rem;
        border: 0;
        border-radius: 12px;
        background: transparent;
        color: var(--muted);
        font: inherit;
        font-weight: 500;
        text-align: left;
        text-decoration: none;
        cursor: pointer;
        transition: background 0.15s, color 0.15s;
    }

    .tab:hover {
        background: var(--hover);
        color: var(--fg);
    }

    .tab.on {
        background: var(--hover-2);
        color: var(--fg);
    }

    .tab.on > :global(svg:first-child) {
        color: var(--accent);
    }

    span {
        flex: 1;
    }
</style>
