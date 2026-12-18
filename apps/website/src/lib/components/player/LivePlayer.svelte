<script lang="ts">
    import { untrack } from "svelte";
    import { Maximize, Minimize, Play, Volume2, VolumeX } from "lucide-svelte";
    import { watchStream, type PlayerState } from "#lib/whep.ts";

    let {
        id,
        autoplay = true,
        muted: startMuted = true,
        controls = true,
    }: { id: string; autoplay?: boolean; muted?: boolean; controls?: boolean } = $props();

    let wrap = $state<HTMLElement>();
    let video = $state<HTMLVideoElement>();
    let status = $state<PlayerState>("connecting");
    let muted = $state(untrack(() => startMuted));
    let started = $state(untrack(() => autoplay));
    let blocked = $state(false);
    let fullscreen = $state(false);
    let active = $state(true);
    let hideTimer: ReturnType<typeof setTimeout> | undefined;

    $effect(() => {
        if (!started) return;

        const watching = watchStream(
            id,
            (next) => (status = next),
            (stream) => {
                if (!video) return;
                if (!stream) {
                    video.srcObject = null;
                    return;
                }
                if (video.srcObject !== stream) video.srcObject = stream;
                void play();
            },
        );

        return () => watching.stop();
    });

    async function play() {
        if (!video) return;
        try {
            await video.play();
            blocked = false;
        } catch {
            if (!muted) {
                muted = true;
                try {
                    await video.play();
                    blocked = false;
                    return;
                } catch {}
            }
            blocked = true;
        }
    }

    function toggleMute() {
        muted = !muted;
        if (video && video.paused) void play();
    }

    function toggleFullscreen() {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void wrap?.requestFullscreen?.();
    }

    function wake() {
      active = true;
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => (active = false), 2500);
    }
</script>

<svelte:document onfullscreenchange={() => (fullscreen = !!document.fullscreenElement)} />

<div class="player" bind:this={wrap} onpointermove={wake} onpointerdown={wake} role="presentation">
    <video bind:this={video} bind:muted playsinline aria-label="Live stream"></video>

    {#if !started}
        <button class="big" type="button" aria-label="Play" onclick={() => (started = true)}>
            <Play size={40} />
        </button>
    {:else if status === "offline"}
        <div class="center">
            <p>This stream isn't live right now.</p>
            <small>It'll start by itself as soon as it is.</small>
        </div>
    {:else if status === "connecting"}
        <div class="center">
            <span class="spin"></span>
            <small>Connecting…</small>
        </div>
    {:else if blocked}
        <button class="big" type="button" aria-label="Play" onclick={play}>
            <Play size={40} />
        </button>
    {/if}

    {#if started && status === "live"}
        {#if muted && !blocked}
            <button class="unmute" type="button" onclick={toggleMute}><VolumeX size={16} /> Click to unmute</button>
        {/if}
    {/if}

    {#if controls && started}
        <div class="bar" class:show={active}>
            <button type="button" aria-label={muted ? "Unmute" : "Mute"} onclick={toggleMute}>
                {#if muted}<VolumeX size={20} />{:else}<Volume2 size={20} />{/if}
            </button>

            <span class="spacer"></span>

            <button type="button" aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"} onclick={toggleFullscreen}>
                {#if fullscreen}<Minimize size={20} />{:else}<Maximize size={20} />{/if}
            </button>
        </div>
    {/if}
</div>

<style>
    .player {
        position: relative;
        width: 100%;
        height: 100%;
        min-height: 160px;
        overflow: hidden;
        background: #000;
        color: #fff;
        font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    }

    video {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: contain;
        background: #000;
    }

    .center {
        position: absolute;
        inset: 0;
        display: grid;
        place-content: center;
        justify-items: center;
        gap: 0.6rem;
        padding: 1rem;
        text-align: center;
    }

    .center p {
        margin: 0;
        font-size: 1.1rem;
        font-weight: 600;
    }

    small {
        color: rgba(255, 255, 255, 0.65);
    }

    .badge {
        padding: 0.15rem 0.8rem;
        font-size: 0.75rem;
        font-weight: 700;
        letter-spacing: 0.14em;
        text-transform: uppercase;
    }

    .spin {
        width: 28px;
        height: 28px;
        border: 3px solid rgba(255, 255, 255, 0.25);
        border-top-color: #f0c685;
        border-radius: 50%;
        animation: turn 0.9s linear infinite;
    }

    @keyframes turn {
        to {
            transform: rotate(360deg);
        }
    }

    .big {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        width: 100%;
        border: 0;
        background: rgba(0, 0, 0, 0.45);
        color: #fff;
        cursor: pointer;
    }

    @keyframes pulse {
        50% {
            opacity: 0.35;
        }
    }

    .unmute {
        position: absolute;
        top: 0.75rem;
        right: 0.75rem;
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        padding: 0.4rem 0.8rem;
        border: 0;
        border-radius: 999px;
        background: rgba(0, 0, 0, 0.7);
        color: #fff;
        font: inherit;
        font-size: 0.85rem;
        cursor: pointer;
    }

    .unmute:hover {
        background: rgba(0, 0, 0, 0.85);
    }

    .bar {
        position: absolute;
        right: 0;
        bottom: 0;
        left: 0;
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 2rem 0.75rem 0.6rem;
        background: linear-gradient(transparent, rgba(0, 0, 0, 0.75));
        opacity: 0;
        transition: opacity 0.25s;
    }

    .bar.show,
    .bar:focus-within {
        opacity: 1;
    }

    .bar button {
        display: grid;
        place-items: center;
        width: 36px;
        height: 36px;
        border: 0;
        border-radius: 8px;
        background: transparent;
        color: #fff;
        cursor: pointer;
    }

    .bar button:hover {
        background: rgba(255, 255, 255, 0.18);
    }

    .spacer {
        flex: 1;
    }

    .brand {
        padding: 0 0.4rem;
        color: rgba(255, 255, 255, 0.75);
        font-size: 1.15rem;
        text-decoration: none;
    }

    .brand:hover {
        color: #f0c685;
    }

    @media (prefers-reduced-motion: reduce) {
        .spin {
            animation: none;
        }
    }
</style>
