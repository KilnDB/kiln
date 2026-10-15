<script lang="ts">
    import { dialog, settle } from "../../lib/confirm.svelte";

    let confirmBtn = $state<HTMLButtonElement>();

    $effect(() => {
        if (dialog.open) confirmBtn?.focus();
    });

    function onKey(e: KeyboardEvent) {
        if (dialog.open && e.key === "Escape") settle(false);
    }
</script>

<svelte:window onkeydown={onKey} />

{#if dialog.open}
    <div
        class="backdrop"
        role="presentation"
        onmousedown={(e) => {
            if (e.target === e.currentTarget) settle(false);
        }}
    >
        <div class="box" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
            <h3 id="confirm-title">{dialog.options.title}</h3>
            {#if dialog.options.message}
                <p>{dialog.options.message}</p>
            {/if}
            <div class="actions">
                <button class="btn ghost" onclick={() => settle(false)}>
                    {dialog.options.cancelLabel ?? "Cancel"}
                </button>
                <button
                    bind:this={confirmBtn}
                    class="btn go"
                    class:danger={dialog.options.danger}
                    onclick={() => settle(true)}
                >
                    {dialog.options.confirmLabel ?? "Confirm"}
                </button>
            </div>
        </div>
    </div>
{/if}

<style>
    .backdrop {
        position: fixed;
        inset: 0;
        z-index: 100;
        display: grid;
        place-items: center;
        padding: 1rem;
        background: rgba(0, 0, 0, 0.6);
        backdrop-filter: blur(4px);
        animation: fade 0.15s ease;
    }

    .box {
        width: min(440px, 100%);
        padding: 1.75rem;
        border: 2px solid var(--line);
        border-radius: 24px;
        background: var(--card);
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.5);
        animation: pop 0.18s ease;
    }

    h3 {
        margin: 0 0 0.5rem;
        font-family: var(--font-display);
        font-weight: 400;
        font-size: 2rem;
        line-height: 1.1;
    }

    p {
        margin: 0 0 1.5rem;
        color: var(--muted);
    }

    .actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.75rem;
    }

    .go.danger {
        background: #ff8a80;
        border-color: #ff8a80;
        color: var(--ink);
    }

    @keyframes fade {
        from {
            opacity: 0;
        }
    }

    @keyframes pop {
        from {
            opacity: 0;
            transform: scale(0.94) translateY(8px);
        }
    }
</style>