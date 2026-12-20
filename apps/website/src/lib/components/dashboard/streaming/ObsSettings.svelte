<script lang="ts">
    import { Check, ArrowRight, Copy } from "lucide-svelte";
    import { copyText } from "#lib/api.ts";

    let { url, secret, hasKey }: { url: string; secret: string | null; hasKey: boolean } = $props();

    let copied = $state("");

    async function copy(what: string, text: string) {
        if (await copyText(text)) {
            copied = what;
            setTimeout(() => (copied = ""), 1500);
        }
    }
</script>

<section class="panel">
    <h2>Stream from OBS</h2>
    <p class="note">In OBS 30 or newer, open <strong>Settings <span class="arrow"><ArrowRight size={14} /></span> Stream</strong> and fill in:</p>

    <dl>
        <div>
            <dt>Service</dt>
            <dd><code>WHIP</code></dd>
        </div>

        <div>
            <dt>Server</dt>
            <dd>
                <code class="long">{url}</code>
                <button class="btn ghost sm" onclick={() => copy("url", url)}>
                    {#if copied === "url"}<Check size={14} /> Copied{:else}<Copy size={14} /> Copy{/if}
                </button>
            </dd>
        </div>

        <div>
            <dt>Stream key</dt>
            <dd>
                {#if secret}
                    <code class="long key">{secret}</code>
                    <button class="btn sm" onclick={() => copy("key", secret)}>
                        {#if copied === "key"}<Check size={14} /> Copied{:else}<Copy size={14} /> Copy{/if}
                    </button>
                {:else if hasKey}
                    <span class="muted">The one you made. It's only shown when it's created, reset it if you lost it.</span>
                {:else}
                    <span class="muted">Create a stream key first.</span>
                {/if}
            </dd>
        </div>
    </dl>

    {#if secret}
        <div class="alert">Copy your key now. You won't be able to see it again.</div>
    {/if}

    <p class="note">OBS may call the stream key a <strong>Bearer Token</strong>, it's the same thing.</p>

    <details>
        <summary>Settings for the lowest delay</summary>
        <p class="note">Under <strong>Settings <span class="arrow"><ArrowRight size={14} /></span> Output</strong> (Advanced mode):</p>
        <ul>
            <li>Encoder: <strong>H.264</strong> (x264, or your graphics card's)</li>
            <li>Rate control: <strong>CBR</strong>, bitrate 3000 to 6000 Kbps</li>
            <li>Keyframe interval: <strong>1 or 2 seconds</strong></li>
            <li>B-frames: <strong>0</strong>. For x264 use <code>bf=0</code> in the custom settings, and the <strong>zerolatency</strong> tune</li>
            <li>The sound is sent as Opus automatically</li>
        </ul>
    </details>
</section>

<style>
    dl {
        display: grid;
        gap: 0.7rem;
        margin: 1rem 0;
    }

    dl div {
        display: grid;
        grid-template-columns: 110px 1fr;
        align-items: center;
        gap: 0.75rem;
    }

    dt {
        color: var(--muted);
    }

    dd {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
        margin: 0;
        min-width: 0;
    }

    code {
        padding: 0.2rem 0.5rem;
        border: 1px solid var(--line);
        border-radius: 8px;
        background: var(--hover);
    }

    .long {
        overflow-wrap: anywhere;
    }

    .key {
        border-color: var(--accent);
    }

    .muted {
        color: var(--muted);
    }

    .arrow {
        display: inline-flex;
        vertical-align: -2px;
    }

    details {
        margin-top: 0.5rem;
        color: var(--muted);
    }

    summary {
        cursor: pointer;
    }

    li {
        margin: 0.25rem 0;
    }

    @media (max-width: 560px) {
        dl div {
            grid-template-columns: 1fr;
            gap: 0.2rem;
        }
    }
</style>
