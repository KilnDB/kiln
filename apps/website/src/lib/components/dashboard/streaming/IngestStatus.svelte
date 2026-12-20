<script lang="ts">
    import { onMount } from "svelte";
    import { MEDIA } from "#lib/media.ts";

    let { id }: { id: string } = $props();

    type Status = { live: boolean; since?: string; viewers?: number; video?: string; audio?: string };

    let status = $state<Status | null>(null);
    let unreachable = $state(false);
    let now = $state(Date.now());

    async function check() {
        try {
            const res = await fetch(`${MEDIA}/live/${encodeURIComponent(id)}`, { cache: "no-store" });
            status = (await res.json()) as Status;
            unreachable = false;
        } catch {
            unreachable = true;
        }
    }

    onMount(() => {
        void check();
        const poll = setInterval(() => {
            if (!document.hidden) void check();
        }, 5000);
        const tick = setInterval(() => (now = Date.now()), 1000);

        return () => {
            clearInterval(poll);
            clearInterval(tick);
        };
    });

    const codec = (mime?: string) => mime?.split("/")[1] ?? "";

    let running = $derived.by(() => {
        if (!status?.since) return "";
        const s = Math.max(0, Math.floor((now - new Date(status.since).getTime()) / 1000));
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        return h ? `${h}h ${m}m` : m ? `${m}m ${s % 60}s` : `${s}s`;
    });

    let live = $derived(!unreachable && !!status?.live);
</script>

<section class="panel status" class:on={live}>
    <span class="dot" aria-hidden="true"></span>

    <div class="text">
        {#if unreachable}
            <strong>Can't reach the media server</strong>
            <small>It may be down for a moment. This page keeps trying.</small>
        {:else if !status}
            <strong>Checking…</strong>
        {:else if live}
            <strong>You're live</strong>
            <small>
                {[codec(status.video), codec(status.audio)].filter(Boolean).join(" + ")} ·
                {status.viewers ?? 0} watching · live for {running}
            </small>
        {:else}
            <strong>Offline</strong>
            <small>Start streaming from OBS and it shows up here.</small>
        {/if}
    </div>
</section>

<style>
    .status {
        display: flex;
        align-items: center;
        gap: 1rem;
    }

    .dot {
        flex: none;
        width: 14px;
        height: 14px;
        border: 2px solid var(--muted);
        border-radius: 50%;
    }

    .on .dot {
        border-color: #ff4d4d;
        background: #ff4d4d;
        box-shadow: 0 0 0 0 rgba(255, 77, 77, 0.6);
        animation: pulse 1.8s ease-out infinite;
    }

    @keyframes pulse {
        to {
            box-shadow: 0 0 0 12px rgba(255, 77, 77, 0);
        }
    }

    .text {
        display: grid;
        gap: 0.1rem;
    }

    .text strong {
        font-size: 1.15rem;
    }

    small {
        color: var(--muted);
    }

    @media (prefers-reduced-motion: reduce) {
        .on .dot {
            animation: none;
        }
    }
</style>
