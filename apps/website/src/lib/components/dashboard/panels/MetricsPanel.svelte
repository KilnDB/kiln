<script lang="ts">
    import { onMount, untrack } from "svelte";
    import { api, errMsg, fmtBytes, type MetricsData } from "#lib/api.js";
    import MetricChart from "#lib/components/dashboard/panels/MetricChart.svelte";

    let { kind, id }: { kind: "app" | "db"; id: string } = $props();

    const RANGES = [
        { value: "1h", label: "1 hour" },
        { value: "6h", label: "6 hours" },
        { value: "24h", label: "24 hours" },
        { value: "7d", label: "7 days" },
    ];

    const GOLD = "#f0c685";
    const GREY = "#9a9a9a";
    const RED = "#ff8a80";

    let range = $state("1h");
    let data = $state<MetricsData | null>(null);
    let error = $state("");

    async function load(r: string) {
        try {
            const res = await api<MetricsData>(`/${kind === "app" ? "apps" : "db"}/${id}/metrics?range=${r}`);
            if (r === range) data = res;
            error = "";
        } catch (e) {
            error = errMsg(e);
        }
    }

    $effect(() => {
        const r = range;
        untrack(() => void load(r));
    });

    onMount(() => {
        const timer = setInterval(() => {
            if (!document.hidden) void load(range);
        }, 30_000);
        return () => clearInterval(timer);
    });

    const count = (n: number) => (n >= 100 ? String(Math.round(n)) : String(+n.toFixed(2)));
    const rate = (n: number) => `${fmtBytes(n)}/s`;
    const pct = (n: number) => `${+n.toFixed(1)}%`;
    const ms = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(2)} s` : n >= 10 ? `${Math.round(n)} ms` : `${n.toFixed(1)} ms`);

    const s = (key: string) => data?.series[key] ?? [];
</script>

<section class="metrics">
    <div class="top">
        <h2>Metrics</h2>
        <div class="chips">
            {#each RANGES as r (r.value)}
                <button class="chip" class:on={range === r.value} onclick={() => (range = r.value)}>{r.label}</button>
            {/each}
        </div>
    </div>

    {#if error}<div class="alert">{error}</div>{/if}

    {#if data}
        {#if kind === "app"}
            <MetricChart
                title="Requests per minute"
                times={data.times}
                {range}
                format={count}
                series={[
                    { name: "Requests", color: GOLD, values: s("requests") },
                    { name: "Errors (5xx)", color: RED, values: s("errors") },
                ]}
            />
            <MetricChart
                title="Traffic"
                times={data.times}
                {range}
                format={rate}
                series={[
                    { name: "Ingress", color: GOLD, values: s("bytes_in") },
                    { name: "Egress", color: GREY, values: s("bytes_out") },
                ]}
            />
            <MetricChart
                title="Response time"
                times={data.times}
                {range}
                format={ms}
                series={[
                    { name: "Average", color: GOLD, values: s("lat_avg") },
                    { name: "p95", color: GREY, values: s("lat_p95") },
                ]}
            />
        {/if}

        <MetricChart
            title="CPU (% of one core)"
            times={data.times}
            {range}
            format={pct}
            threshold={data.limits.cpu ? { value: data.limits.cpu, label: "CPU limit" } : null}
            series={[{ name: "CPU", color: GOLD, values: s("cpu") }]}
        />
        <MetricChart
            title="Memory"
            times={data.times}
            {range}
            format={fmtBytes}
            threshold={data.limits.mem ? { value: data.limits.mem, label: "Memory limit" } : null}
            series={[{ name: "Memory", color: GOLD, values: s("mem") }]}
        />

        {#if kind === "db"}
            <MetricChart
                title="Network"
                times={data.times}
                {range}
                format={rate}
                series={[
                    { name: "In", color: GOLD, values: s("bytes_in") },
                    { name: "Out", color: GREY, values: s("bytes_out") },
                ]}
            />
            <MetricChart
                title="Connections"
                times={data.times}
                {range}
                format={count}
                series={[{ name: "Clients", color: GOLD, values: s("connections") }]}
            />
            <MetricChart
                title="Storage"
                times={data.times}
                {range}
                format={fmtBytes}
                series={[{ name: "Used", color: GOLD, values: s("disk") }]}
            />
        {/if}

        <p class="note">One reading a minute, kept for 7 days. Hover a chart to see the exact number.</p>
    {:else if !error}
        <p class="note">Loading…</p>
    {/if}
</section>

<style>
    .metrics {
        margin-top: 2rem;
    }

    .top {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        margin-bottom: 1rem;
    }

    h2 {
        margin: 0;
    }

    .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
    }

    .chip {
        padding: 0.35rem 0.85rem;
        border: 2px solid var(--line);
        border-radius: 999px;
        background: transparent;
        color: var(--muted);
        cursor: pointer;
    }

    .chip:hover {
        border-color: var(--accent-2);
    }

    .chip.on {
        border-color: var(--accent);
        color: var(--accent);
    }
</style>
