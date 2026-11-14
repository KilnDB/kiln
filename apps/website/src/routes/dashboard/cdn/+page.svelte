<script lang="ts">
    import { onMount } from "svelte";
    import { Check, Trash2, Upload } from "lucide-svelte";
    import FileThumb from "#lib/components/dashboard/FileThumb.svelte";
    import { confirmDialog } from "#lib/confirm.svelte.js";
    import { api, copyText, errMsg, fmtBytes, fmtDate, type CdnImage } from "#lib/api.js";
    import UsageMeters from "#lib/components/dashboard/panels/UsageMeters.svelte";

    let meters = $state<{ refresh: () => void }>();

    type FileType = { ext: string; kind: string; mime: string; maxBytes: number };

    const LIMIT = 24;

    let images = $state<CdnImage[]>([]);
    let types = $state<FileType[]>([]);
    let loaded = $state(false);
    let hasMore = $state(false);
    let loadingMore = $state(false);
    let error = $state("");
    let uploading = $state("");
    let dragging = $state(false);
    let copied = $state("");
    let input = $state<HTMLInputElement>();

    let accept = $derived(types.map((t) => `.${t.ext}`).join(","));

    /* "Image · up to 10 MB · png, jpg …" per kind, for the help text */
    let groups = $derived.by(() => {
        const map = new Map<string, { exts: string[]; max: number }>();
        for (const t of types) {
            const g = map.get(t.kind) ?? { exts: [], max: t.maxBytes };
            g.exts.push(t.ext);
            map.set(t.kind, g);
        }
        return [...map.entries()];
    });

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

    onMount(async () => {
        load();
        try {
            types = (await api<{ types: FileType[] }>("/images/types")).types;
        } catch {}
    });

    function problem(file: File): string | null {
        if (!types.length) return null;
        const ext = file.name.includes(".") ? file.name.split(".").pop()!.toLowerCase() : "";
        const t = types.find((x) => x.ext === ext);
        if (!t) return "that file type isn't allowed";
        if (file.size > t.maxBytes) return `${t.kind} files can be up to ${fmtBytes(t.maxBytes)}`;
        return null;
    }

    async function upload(files: FileList | File[]) {
        const list = [...files];
        const failed: string[] = [];
        error = "";

        for (const [i, file] of list.entries()) {
            const bad = problem(file);
            if (bad) {
                failed.push(`${file.name}: ${bad}`);
                continue;
            }

            uploading = list.length > 1 ? `Uploading ${i + 1} of ${list.length}…` : "Uploading…";
            try {
                const fd = new FormData();
                fd.append("file", file);
                const r = await api<{ image: CdnImage }>("/images", { method: "POST", body: fd });
                images = [r.image, ...images];
            } catch (e) {
                failed.push(`${file.name}: ${errMsg(e)}`);
            }
        }

        uploading = "";
        if (failed.length) error = failed.join("\n");
        if (input) input.value = "";
    }

    function onDrop(e: DragEvent) {
        e.preventDefault();
        dragging = false;
        if (e.dataTransfer?.files.length) upload(e.dataTransfer.files);
    }

    async function remove(img: CdnImage) {
        const ok = await confirmDialog({
            title: "Delete this file?",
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

    const dims = (v: { width: number; height: number }) => (v.width ? ` · ${v.width}×${v.height}` : "");
</script>

<div class="page-head">
    <div>
        <h1>CDN</h1>
        <p class="sub">Upload files and get fast links to them.</p>
    </div>
</div>

<UsageMeters bind:this={meters} only="cdn_bytes" />

{#if error}<div class="alert" style="white-space: pre-line">{error}</div>{/if}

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
    <strong>{uploading || "Drop files here or click to upload"}</strong>
    <input
        bind:this={input}
        type="file"
        {accept}
        multiple
        hidden
        disabled={!!uploading}
        onchange={(e) => e.currentTarget.files && upload(e.currentTarget.files)}
    />
</label>

{#if groups.length}
    <details class="types">
        <summary>Allowed files</summary>
        <ul>
            {#each groups as [kind, g]}
                <li>
                    <strong>{kind}</strong> · up to {fmtBytes(g.max)} · <span>{g.exts.join(", ")}</span>
                </li>
            {/each}
        </ul>
    </details>
{/if}

{#if !loaded}
    <p class="empty">Loading…</p>
{:else if images.length === 0}
    <p class="empty">Nothing here yet.</p>
{:else}
    <div class="gallery">
        {#each images as img (img.id)}
            <article class="panel item">
                <FileThumb file={img} />
                <p class="note name" title={img.name ?? img.id}>{img.name ?? img.id.slice(0, 8)}</p>
                <p class="note">{fmtDate(img.created_at)}</p>
                <div class="chips">
                    {#each variants(img) as [name, v]}
                        <button
                            class="btn ghost sm"
                            title="Copy link"
                            onclick={() => copy(`${img.id}:${name}`, v.url)}
                        >
                            {#if copied === `${img.id}:${name}`}<Check size={14} />{/if}
                            {name}{dims(v)} · {fmtBytes(v.bytes)}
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
        margin-bottom: 0.75rem;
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

    .types {
        margin-bottom: 1.75rem;
        color: var(--muted);
        font-size: 0.9rem;
    }

    .types summary {
        cursor: pointer;
    }

    .types ul {
        margin: 0.5rem 0 0;
        padding-left: 1.2rem;
    }

    .types strong {
        color: var(--fg);
        text-transform: capitalize;
    }

    .gallery {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
        gap: 1.25rem;
    }

    .item {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        margin: 0;
        padding: 1rem;
    }

    .item p {
        margin: 0;
    }

    .name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        color: var(--fg);
        font-weight: 600;
    }

    .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
    }
</style>