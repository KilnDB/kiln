<script lang="ts">
    import { onMount } from "svelte";
    import { api, fmtBytes, type UsageInfo } from "../../lib/api";

    let { only = null }: { only?: "databases" | "apps" | "cdn_bytes" | null } = $props();

    let data = $state<UsageInfo | null>(null);

    export async function refresh() {
        try {
            data = await api<UsageInfo>("/usage");
        } catch {}
    }

    onMount(refresh);

    const PLAN: Record<string, string> = { default: "Standard", beta: "Beta", admin: "Admin" };

    let rows = $derived(
        data
            ? [
                  { key: "databases", label: "Databases", used: data.usage.databases, limit: data.limits.databases, fmt: (n: number) => String(n) },
                  { key: "apps", label: "Apps", used: data.usage.apps, limit: data.limits.apps, fmt: (n: number) => String(n) },
                  { key: "cdn_bytes", label: "CDN storage", used: data.usage.cdn_bytes, limit: data.limits.cdn_bytes, fmt: fmtBytes },
              ].filter((r) => !only || r.key === only)
            : [],
    );

    const pct = (used: number, limit: number | null) =>
        limit === null ? 0 : limit === 0 ? 100 : Math.min(100, (used / limit) * 100);
</script>

{#if data}
    <section class="panel">
        <h2>
            {only ? "Storage" : "Your plan"}
            {#if !only}<span class="badge {data.plan}">{PLAN[data.plan] ?? data.plan}</span>{/if}
        </h2>

        {#each rows as r (r.key)}
            <div class="meter">
                <div class="top">
                    <span>{r.label}</span>
                    <span class="muted">
                        {r.fmt(r.used)}{r.limit === null ? " · unlimited" : ` of ${r.fmt(r.limit)}`}
                    </span>
                </div>
                {#if r.limit !== null}
                    <div class="bar"><div class="fill" class:hot={pct(r.used, r.limit) >= 90} style="width: {pct(r.used, r.limit)}%"></div></div>
                {/if}
            </div>
        {/each}
    </section>
{/if}

<style>
    .meter + .meter {
        margin-top: 1rem;
    }

    .top {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        margin-bottom: 0.35rem;
    }

    .muted {
        color: var(--muted);
        font-size: 0.9rem;
    }

    .bar {
        height: 10px;
        border-radius: 999px;
        background: var(--bg);
        border: 1px solid var(--line);
        overflow: hidden;
    }

    .fill {
        height: 100%;
        background: var(--accent);
        transition: width 0.3s;
    }

    .fill.hot {
        background: #ff8a80;
    }
</style>
