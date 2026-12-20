<script lang="ts">
    import { Check, Copy } from "lucide-svelte";
    import { copyText } from "#lib/api.ts";
    import LivePlayer from "#lib/components/player/LivePlayer.svelte";

    let { id }: { id: string } = $props();

    let autoplay = $state(true);
    let muted = $state(true);
    let controls = $state(true);
    let layout = $state<"responsive" | "1280x720" | "960x540" | "640x360">("responsive");
    let copied = $state("");

    let origin = $derived(typeof location === "undefined" ? "https://kilndb.com" : location.origin);

    let link = $derived.by(() => {
        const off = [!autoplay && "autoplay=0", !muted && "muted=0", !controls && "controls=0"].filter(Boolean);
        return `${origin}/embed/${id}${off.length ? `?${off.join("&")}` : ""}`;
    });

    let code = $derived.by(() => {
        const allow = `allow="autoplay; fullscreen" allowfullscreen`;

        if (layout === "responsive") {
            return `<div style="position:relative;padding-bottom:56.25%;height:0">
  <iframe src="${link}" ${allow}
    style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe>
</div>`;
        }

        const [width, height] = layout.split("x");
        return `<iframe src="${link}" width="${width}" height="${height}" ${allow}
  style="border:0;max-width:100%"></iframe>`;
    });

    async function copy(what: string, text: string) {
        if (await copyText(text)) {
            copied = what;
            setTimeout(() => (copied = ""), 1500);
        }
    }
</script>

<section class="panel">
    <h2>Show your stream on a website</h2>
    <p class="note">Paste this where you want the player. It always shows your stream, live or offline.</p>

    <div class="options">
        <label><input type="checkbox" bind:checked={autoplay} /> Start by itself</label>
        <label><input type="checkbox" bind:checked={muted} /> Start muted</label>
        <label><input type="checkbox" bind:checked={controls} /> Show controls</label>

        <label class="select">
            Size
            <select bind:value={layout}>
                <option value="responsive">Fits its page (16:9)</option>
                <option value="1280x720">1280 × 720</option>
                <option value="960x540">960 × 540</option>
                <option value="640x360">640 × 360</option>
            </select>
        </label>
    </div>

    <pre class="code">{code}</pre>

    <div class="row">
        <button class="btn sm" onclick={() => copy("code", code)}>
            {#if copied === "code"}<Check size={14} /> Copied{:else}<Copy size={14} /> Copy code{/if}
        </button>
        <button class="btn ghost sm" onclick={() => copy("link", link)}>
            {#if copied === "link"}<Check size={14} /> Copied{:else}<Copy size={14} /> Copy link{/if}
        </button>
        <a class="btn ghost sm" href={link} target="_blank" rel="noopener">Open</a>
    </div>

    <h3>Preview</h3>
    <div class="preview">
        {#key `${autoplay}${muted}${controls}`}
            <LivePlayer {id} {autoplay} {muted} {controls} />
        {/key}
    </div>

    <p class="note">
        Browsers only allow autoplay with the sound off, so viewers click to unmute. If your site sets security headers,
        it has to allow framing from {origin}.
    </p>
</section>

<style>
    .options {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.6rem 1.4rem;
        margin: 1rem 0;
    }

    label {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        cursor: pointer;
    }

    .select {
        gap: 0.6rem;
    }

    h3 {
        margin: 1.5rem 0 0.6rem;
    }

    .preview {
        aspect-ratio: 16 / 9;
        width: 100%;
        max-width: 720px;
        overflow: hidden;
        border: 1px solid var(--line);
        border-radius: 14px;
    }
</style>
