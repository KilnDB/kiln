<script lang="ts">
    import { Check, Flame } from "lucide-svelte";
    import type { MigrationJob } from "#lib/api.ts";

    let {
        job,
        oncancel,
        onretry,
    }: { job: MigrationJob; oncancel: () => void; onretry: () => void } = $props();

    let running = $derived(job.status === "running");

    const steps = $derived([
        { label: "Create the new database", done: job.percent >= 4 || job.status === "done" },
        { label: "Copy everything across", done: job.status === "done", active: running && job.percent >= 4 },
        { label: "Finish up", done: job.status === "done" },
    ]);
</script>

<section class="box" class:failed={job.status === "failed"}>
    <div class="flame"><span class="ring"></span><Flame size={30} /></div>

    {#if job.status === "failed"}
        <h2>Migration stopped</h2>
        <div class="alert">{job.error}</div>
        <button class="btn" onclick={onretry}>Start over</button>
    {:else}
        <h2>{job.status === "done" ? "All moved over" : `Moving to ${job.name}`}</h2>

        <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(job.percent)}>
            <div class="fill" class:live={running} style="width: {job.percent}%"></div>
        </div>
        <div class="read">
            <strong>{Math.round(job.percent)}%</strong>
            <span>{job.phase}{job.detail ? ` · ${job.detail}` : ""}</span>
        </div>

        <ul>
            {#each steps as s (s.label)}
                <li class:done={s.done} class:now={s.active && !s.done}>
                    <span class="mark">
                        {#if s.done}<Check size={13} />{:else if s.active}<span class="spin"></span>{/if}
                    </span>
                    {s.label}
                </li>
            {/each}
        </ul>

        {#if job.status === "done"}
            {#if job.warnings > 0}
                <p class="note">
                    {job.warnings} item{job.warnings === 1 ? "" : "s"} couldn't be copied, for example an extension or
                    a setting Kiln doesn't have. Everything else is in.
                </p>
            {/if}
            <p class="note">Opening your new database…</p>
        {:else}
            <button class="btn ghost sm" onclick={oncancel}>Cancel</button>
        {/if}
    {/if}
</section>

<style>
    .box {
        display: grid;
        justify-items: center;
        gap: 1.1rem;
        padding: 2.5rem 1.5rem;
        border: 2px solid var(--line);
        border-radius: 24px;
        background: var(--card);
        text-align: center;
    }

    .flame {
        position: relative;
        display: grid;
        place-items: center;
        width: 76px;
        height: 76px;
        color: var(--accent);
    }

    @keyframes ping {
        0% {
            opacity: 0.8;
            transform: scale(0.55);
        }
        100% {
            opacity: 0;
            transform: scale(1.25);
        }
    }

    h2 {
        margin: 0;
        font-family: var(--font-display);
        font-size: clamp(1.9rem, 5vw, 2.4rem);
        font-weight: 400;
        line-height: 1.05;
    }

    .bar {
        width: min(480px, 100%);
        height: 14px;
        overflow: hidden;
        border: 1px solid var(--line);
        border-radius: 999px;
        background: var(--bg);
    }

    .fill {
        height: 100%;
        border-radius: 999px;
        background: var(--accent);
        transition: width 0.6s ease;
    }

    .fill.live {
        background-image: linear-gradient(
            45deg,
            rgba(255, 255, 255, 0.25) 25%,
            transparent 25%,
            transparent 50%,
            rgba(255, 255, 255, 0.25) 50%,
            rgba(255, 255, 255, 0.25) 75%,
            transparent 75%
        );
        background-size: 28px 28px;
        animation: slide 1s linear infinite;
    }

    @keyframes slide {
        to {
            background-position: 28px 0;
        }
    }

    .read {
        display: grid;
        gap: 0.15rem;
    }

    .read strong {
        font-size: 1.5rem;
    }

    .read span {
        color: var(--muted);
    }

    ul {
        display: grid;
        gap: 0.6rem;
        margin: 0.25rem 0 0;
        padding: 0;
        list-style: none;
        text-align: left;
    }

    li {
        display: flex;
        align-items: center;
        gap: 0.7rem;
        color: var(--muted);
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
    }

    .done .mark {
        border-color: var(--accent);
        background: var(--accent);
        color: var(--ink);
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

    .note {
        max-width: 440px;
        margin: 0;
    }

    @media (prefers-reduced-motion: reduce) {
        .ring,
        .fill.live,
        .spin {
            animation: none;
        }
    }
</style>
