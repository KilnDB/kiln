<script lang="ts">
    import { Check } from "lucide-svelte";
    import { setTheme, theme, type ThemeChoice } from "#lib/theme.svelte.ts";

    const OPTIONS: { id: ThemeChoice; label: string; blurb: string }[] = [
        { id: "dark", label: "Dark", blurb: "Easy on the eyes at night" },
        { id: "light", label: "Light", blurb: "Bright and clean" },
        { id: "system", label: "System", blurb: "Matches your device" },
    ];
</script>

<section>
    <h2>Appearance</h2>
    <p class="sub">Choose how Kiln looks. It's saved on this device.</p>

    <div class="grid" role="radiogroup" aria-label="Theme">
        {#each OPTIONS as o (o.id)}
            <button
                type="button"
                role="radio"
                aria-checked={theme.choice === o.id}
                class="opt"
                class:on={theme.choice === o.id}
                onclick={() => setTheme(o.id)}
            >
                <span class="preview {o.id}">
                    <i class="bar"></i>
                    <i class="line"></i>
                    <i class="line short"></i>
                    <i class="dot"></i>
                </span>
                <span class="label">
                    <strong>{o.label}</strong>
                    <small>{o.blurb}</small>
                </span>
                {#if theme.choice === o.id}<span class="check"><Check size={14} /></span>{/if}
            </button>
        {/each}
    </div>
</section>

<style>
    h2 {
        margin: 0;
        font-size: 1.5rem;
    }

    .sub {
        margin: 0.2rem 0 1.25rem;
        color: var(--muted);
    }

    .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
        gap: 1rem;
    }

    .opt {
        position: relative;
        display: grid;
        gap: 0.8rem;
        padding: 0.8rem;
        border: 2px solid var(--line);
        border-radius: 18px;
        background: var(--card);
        color: var(--fg);
        font: inherit;
        text-align: left;
        cursor: pointer;
        transition: border-color 0.2s, transform 0.2s;
    }

    .opt:hover {
        border-color: var(--accent-2);
        transform: translateY(-2px);
    }

    .opt.on {
        border-color: var(--accent);
    }

    .preview {
        position: relative;
        display: block;
        height: 96px;
        padding: 0.7rem;
        overflow: hidden;
        border-radius: 12px;
        border: 1px solid rgba(128, 128, 128, 0.35);
    }

    .preview.dark {
        --p-bg: #1a1a1a;
        --p-fg: #ffffff;
        --p-line: rgba(255, 255, 255, 0.25);
        background: var(--p-bg);
    }

    .preview.light {
        --p-bg: #f7f3ec;
        --p-fg: #201617;
        --p-line: rgba(32, 22, 23, 0.25);
        background: var(--p-bg);
    }

    .preview.system {
        --p-fg: #888;
        --p-line: rgba(128, 128, 128, 0.4);
        background: linear-gradient(115deg, #1a1a1a 50%, #f7f3ec 50%);
    }

    .preview i {
        display: block;
        border-radius: 4px;
    }

    .bar {
        width: 40%;
        height: 10px;
        margin-bottom: 0.55rem;
        background: var(--p-fg);
        opacity: 0.8;
    }

    .line {
        width: 80%;
        height: 6px;
        margin-bottom: 0.4rem;
        background: var(--p-line);
    }

    .line.short {
        width: 55%;
    }

    .dot {
        position: absolute;
        right: 0.7rem;
        bottom: 0.7rem;
        width: 22px;
        height: 22px;
        border-radius: 50%;
        background: #f0c685;
    }

    .label {
        display: grid;
        padding: 0 0.2rem 0.2rem;
    }

    small {
        color: var(--muted);
    }

    .check {
        position: absolute;
        top: 1.3rem;
        right: 1.3rem;
        display: grid;
        place-items: center;
        width: 24px;
        height: 24px;
        border-radius: 50%;
        background: var(--accent);
        color: var(--ink);
    }

    @media (prefers-reduced-motion: reduce) {
        .opt {
            transition: none;
        }
    }
</style>
