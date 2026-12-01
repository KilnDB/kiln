<script lang="ts">
    let { text }: { text: string } = $props();

    type Part = { kind: "text" | "code" | "bold" | "link"; value: string; href?: string };

    let parts = $derived.by(() => {
        const out: Part[] = [];
        const re = /`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
        let last = 0;

        for (const m of text.matchAll(re)) {
            const at = m.index ?? 0;
            if (at > last) out.push({ kind: "text", value: text.slice(last, at) });

            if (m[1] !== undefined) {
                out.push({ kind: "code", value: m[1] });
            } else if (m[2] !== undefined) {
                out.push({ kind: "bold", value: m[2] });
            } else {
                const href = m[4]!;
                const safe = href.startsWith("/") || href.startsWith("https://");
                out.push(safe ? { kind: "link", value: m[3]!, href } : { kind: "text", value: m[3]! });
            }
            last = at + m[0].length;
        }

        if (last < text.length) out.push({ kind: "text", value: text.slice(last) });
        return out;
    });
</script>

{#each parts as p}{#if p.kind === "code"}<code>{p.value}</code>{:else if p.kind === "bold"}<strong>{p.value}</strong>{:else if p.kind === "link"}<a href={p.href}>{p.value}</a>{:else}{p.value}{/if}{/each}

<style>
    code {
        padding: 0.1rem 0.4rem;
        border-radius: 6px;
        background: rgba(255, 255, 255, 0.08);
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 0.88em;
    }

    a {
        color: var(--accent);
    }
</style>