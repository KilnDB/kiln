<script lang="ts">
    import { File, FileArchive, FileAudio, FileText, FileVideo, Type } from "lucide-svelte";
    import type { CdnImage } from "../../lib/api";

    let { file }: { file: CdnImage } = $props();

    const icons = {
        video: FileVideo,
        audio: FileAudio,
        document: FileText,
        font: Type,
        archive: FileArchive,
    } as const;

    let kind = $derived(file.kind ?? "image");
    let thumb = $derived(Object.values(file.variants).sort((a, b) => a.width - b.width)[0]);
    let ext = $derived(file.name?.includes(".") ? file.name.split(".").pop()!.toUpperCase() : "");
    let Icon = $derived(icons[kind as keyof typeof icons] ?? File);
</script>

<div class="thumb">
    {#if kind === "image" && thumb}
        <img src={thumb.url} alt="" loading="lazy" />
    {:else}
        <div class="icon">
            <Icon size={38} />
            {#if ext}<span>{ext}</span>{/if}
        </div>
    {/if}
</div>

<style>
    .thumb {
        display: grid;
        place-items: center;
        aspect-ratio: 4 / 3;
        border-radius: 14px;
        background: var(--bg);
        overflow: hidden;
    }

    img {
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
    }

    .icon {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.4rem;
        color: var(--accent-2);
    }

    .icon span {
        font-size: 0.8rem;
        font-weight: 700;
        letter-spacing: 0.06em;
        color: var(--muted);
    }
</style>