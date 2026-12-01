<script lang="ts">
    import { Check, Flame } from "lucide-svelte";

    let {
        title,
        steps,
        done = false,
        error = "",
        note = "",
        onretry,
        onback,
    }: {
        title: string;
        steps: string[];
        done?: boolean;
        error?: string;
        note?: string;
        onretry?: () => void;
        onback?: () => void;
    } = $props();

    let active = $state(0);

    $effect(() => {
        if (done || error) return;
        const timer = setInterval(() => {
            if (active < steps.length - 1) active++;
        }, 1300);
        return () => clearInterval(timer);
    });

    let finished = $derived(done ? steps.length : active);
</script>

<div class="box" class:failed={!!error}>
    <div class="flame">
        <span class="ring"></span>
        <span class="ring two"></span>
        <Flame size={34} />
    </div>

    {#if error}
        <h2>Something went wrong</h2>
        <div class="alert">{error}</div>
        <div class="actions">
            {#if onretry}<button class="btn" onclick={onretry}>Try again</button>{/if}
            {#if onback}<button class="btn ghost" onclick={onback}>Go back</button>{/if}
        </div>
    {:else}
        <h2>{done ? "All set" : title}</h2>

        <ul>
            {#each steps as label, i}
                <li class:done={i < finished} class:now={i === finished && !done}>
                    <span class="mark">
                        {#if i < finished}
                            <Check size={14} />
                        {:else if i === finished}
                            <span class="spin"></span>
                        {/if}
                    </span>
                    {label}
                </li>
            {/each}
        </ul>

        {#if note}<p class="note">{note}</p>{/if}
    {/if}
</div>

<style>
    .box {
        display: grid;
        justify-items: center;
        gap: 1.25rem;
        padding: 3rem 1.5rem;
        border: 2px solid var(--line);
        border-radius: 28px;
        background: var(--card);
        text-align: center;
    }

    .flame {
        position: relative;
        display: grid;
        place-items: center;
        width: 84px;
        height: 84px;
        color: var(--accent);
    }

    .ring.two {
        animation-delay: 1.2s;
    }

    .failed .ring {
        animation: none;
    }

    @keyframes ping {
        0% {
            transform: scale(0.55);
            opacity: 0.8;
        }
        100% {
            transform: scale(1.25);
            opacity: 0;
        }
    }

    h2 {
        margin: 0;
        font-family: var(--font-display);
        font-weight: 400;
        font-size: clamp(2rem, 6vw, 2.6rem);
        line-height: 1;
    }

    ul {
        display: grid;
        gap: 0.7rem;
        margin: 0;
        padding: 0;
        list-style: none;
        text-align: left;
    }

    li {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        color: var(--muted);
        transition: color 0.3s;
    }

    li.done,
    li.now {
        color: var(--fg);
    }

    .mark {
        display: grid;
        place-items: center;
        width: 22px;
        height: 22px;
        border: 2px solid var(--line);
        border-radius: 50%;
        transition: background 0.3s, border-color 0.3s;
    }

    .done .mark {
        border-color: var(--accent);
        background: var(--accent);
        color: var(--ink, #1a1a1a);
    }

    .spin {
        width: 10px;
        height: 10px;
        border: 2px solid var(--accent);
        border-top-color: transparent;
        border-radius: 50%;
        animation: turn 0.8s linear infinite;
    }

    @keyframes turn {
        to {
            transform: rotate(360deg);
        }
    }

    .alert {
        max-width: 480px;
        text-align: left;
    }

    .actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 0.75rem;
    }

    .note {
        margin: 0;
        max-width: 420px;
    }

    @media (prefers-reduced-motion: reduce) {
        .ring,
        .spin {
            animation: none;
        }
    }
</style>
