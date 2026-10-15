<script lang="ts">
    import { onMount } from "svelte";
    import { Check, Trash2, Upload } from "lucide-svelte";
    import { api, copyText, errMsg, fmtBytes, fmtDate, type CdnImage } from "../../../lib/api";
    import { confirmDialog } from "../../../lib/confirm.svelte";

    const LIMIT = 24;

    let images = $state<CdnImage[]>([]);
    let loaded = $state(false);
    let hasMore = $state(false);
    let loadingMore = $state(false);
    let error = $state("");
    let uploading = $state(false);
    let dragging = $state(false);
    let copied = $state("");
    let input = $state<HTMLInputElement>();

    const variants = (img: CdnImage) =>
        Object.entries(img.variants).sort(([, a], [, b]) => a.width - b.width);

    async function load() {
        loadingMore = true;
        try {
            const r = await api<{ images: CdnImage[]; hasMore: boolean }>(
                `/images?limit=${LIMIT}&offset=${images.length}`,
            );
            images = [...images, ...r.images];
            hasMore = r.hasMore;
        } catch (e) {
            error = errMsg(e);
        } finally {
            loadingMore = false;
            loaded = true;
        }
    }

    onMount(load);

    async function upload(files: FileList | File[]) {
        uploading = true;
        error = "";
        try {
            for (const file of files) {
                const fd = new FormData();
                fd.append("file", file);
                const r = await api<{ image: CdnImage }>("/images", { method: "POST", body: fd });
                images = [r.image, ...images];
            }
        } catch (e) {
            error = errMsg(e);
        } finally {
            uploading = false;
            if (input) input.value = "";
        }
    }

    function onDrop(e: DragEvent) {
        e.preventDefault();
        dragging = false;
        if (e.dataTransfer?.files.length) upload(e.dataTransfer.files);
    }

    async function remove(img: CdnImage) {
        const ok = await confirmDialog({
            title: "Delete this image?",
            message: "Its links will stop working.",
            confirmLabel: "Delete",
            danger: true,
        });
        if (!ok) return;

        try {
            await api(`/images/${img.id}`, { method: "DELETE" });
            images = images.filter((i) => i.id !== img.id);
        } catch (e) {
            error = errMsg(e);
        }
    }

    async function copy(key: string, url: string) {
        if (await copyText(url)) {
            copied = key;
            setTimeout(() => (copied = copied === key ? "" : copied), 1500);
        }
    }
</script>

<div class="page-head">
    <div>
        <h1>CDN</h1>
        <p class="sub">Upload images and get fast links to every size.</p>
    </div>
</div>

{#if error}<div class="alert">{error}</div>{/if}

<label
    class="drop"
    class:dragging
    ondragover={(e) => {
        e.preventDefault();
        dragging = true;
    }}
    ondragleave={() => (dragging = false)}
    ondrop={onDrop}
>
    <Upload size={26} />
    <strong>{uploading ? "Uploading…" : "Drop images here or click to upload"}</strong>
    <span class="note">Max size is set by the server.</span>
    <input
        bind:this={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        disabled={uploading}
        onchange={(e) => e.currentTarget.files && upload(e.currentTarget.files)}
    />
</label>

{#if !loaded}
    <p class="empty">Loading…</p>
{:else if images.length === 0}
    <p class="empty">Nothing here yet.</p>
{:else}
    <div class="gallery">
        {#each images as img (img.id)}
            {@const vs = variants(img)}
            <article class="panel item">
                {#if vs[0]}
                    <div class="thumb"><img src={vs[0][1].url} alt="" loading="lazy" /></div>
                {/if}
                <p class="note">{img.id.slice(0, 8)} · {fmtDate(img.created_at)}</p>
                <div class="chips">
                    {#each vs as [name, v]}
                        <button
                            class="btn ghost sm"
                            title="Copy link"
                            onclick={() => copy(`${img.id}:${name}`, v.url)}
                        >
                            {#if copied === `${img.id}:${name}`}<Check size={14} />{/if}
                            {name} · {v.width}×{v.height} · {fmtBytes(v.bytes)}
                        </button>
                    {/each}
                </div>
                <button class="btn danger sm" onclick={() => remove(img)}>
                    <Trash2 size={14} /> Delete
                </button>
            </article>
        {/each}
    </div>

    {#if hasMore}
        <div class="row" style="justify-content: center; margin-top: 1.5rem">
            <button class="btn ghost" disabled={loadingMore} onclick={load}>
                {loadingMore ? "Loading…" : "Load more"}
            </button>
        </div>
    {/if}
{/if}

<style>
    .drop {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.35rem;
        padding: 2rem 1rem;
        margin-bottom: 1.75rem;
        border: 2px dashed var(--line);
        border-radius: 22px;
        text-align: center;
        cursor: pointer;
        transition: border-color 0.15s, background 0.15s;
    }

    .drop:hover,
    .drop.dragging {
        border-color: var(--accent);
        background: var(--card);
    }

    .gallery {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
        gap: 1.25rem;
    }

    .item {
        display: flex;
        flex-direction: column;
        gap: 0.6rem;
        margin: 0;
        padding: 1rem;
    }

    .thumb {
        display: grid;
        place-items: center;
        aspect-ratio: 4 / 3;
        border-radius: 14px;
        background: var(--bg);
        overflow: hidden;
    }

    .thumb img {
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
    }

    .item p {
        margin: 0;
    }

    .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
    }
</style>