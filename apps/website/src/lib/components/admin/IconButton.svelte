<script lang="ts">
    let {
        title,
        icon: Icon,
        tone = "neutral",
        href,
        onclick,
        disabled = false,
    }: {
        title: string;
        icon: any;
        tone?: "neutral" | "green" | "red" | "orange" | "blue";
        href?: string;
        onclick?: () => void;
        disabled?: boolean;
    } = $props();
</script>

{#if href}
    <a class="ib {tone}" {href} {title} aria-label={title}><Icon size={18} /></a>
{:else}
    <button class="ib {tone}" type="button" {title} aria-label={title} {onclick} {disabled}>
        <Icon size={18} />
    </button>
{/if}

<style>
    .ib {
        display: grid;
        flex: none;
        place-items: center;
        width: 36px;
        height: 36px;
        border: 0;
        border-radius: 10px;
        background: transparent;
        color: var(--muted);
        cursor: pointer;
        text-decoration: none;
        transition: background 0.15s, color 0.15s;
    }

    .ib:hover:not(:disabled) {
        background: var(--hover-2);
        color: var(--fg);
    }

    .ib:disabled {
        cursor: not-allowed;
        opacity: 0.45;
    }

    .green {
        color: #2f9e4a;
    }

    .red {
        color: #e5675d;
    }

    .orange {
        color: #e0823d;
    }

    .blue {
        color: #4c86d8;
    }
</style>
