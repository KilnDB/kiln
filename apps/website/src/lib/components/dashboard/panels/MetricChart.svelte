<script lang="ts">
    import { ChevronDown } from "lucide-svelte";

    type Series = { name: string; color: string; values: (number | null)[] };

    let {
        title,
        times,
        series,
        format,
        threshold = null,
        range = "1h",
        height = 230,
    }: {
        title: string;
        times: number[];
        series: Series[];
        format: (n: number) => string;
        threshold?: { value: number; label: string } | null;
        range?: string;
        height?: number;
    } = $props();

    const PAD = { top: 14, right: 16, bottom: 28, left: 66 };

    let open = $state(true);
    let width = $state(700);
    let hover = $state<number | null>(null);
    let svg = $state<SVGSVGElement>();

    let n = $derived(times.length);
    let plotW = $derived(Math.max(10, width - PAD.left - PAD.right));
    let plotH = $derived(height - PAD.top - PAD.bottom);

    let hasData = $derived(series.some((s) => s.values.some((v) => v !== null)));
    let max = $derived(
        Math.max(0, threshold?.value ?? 0, ...series.flatMap((s) => s.values.filter((v): v is number => v !== null))),
    );
    let scale = $derived(niceScale(max));

    function niceScale(top: number) {
        if (!(top > 0)) return { top: 1, ticks: [0, 0.5, 1] };
        const raw = top / 4;
        const pow = 10 ** Math.floor(Math.log10(raw));
        const step = ([1, 2, 2.5, 5, 10] as const).map((m) => m * pow).find((s) => s >= raw) ?? raw;
        const rounded = Math.ceil(top / step - 1e-9) * step;
        const ticks: number[] = [];
        for (let i = 0; i * step <= rounded * 1.0001; i++) ticks.push(i * step);
        return { top: rounded, ticks };
    }

    const x = (i: number) => PAD.left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
    const y = (v: number) => PAD.top + plotH - (v / scale.top) * plotH;

    function pathOf(values: (number | null)[]) {
        let d = "";
        let pen = false;
        values.forEach((v, i) => {
            if (v === null) {
                pen = false;
                return;
            }
            d += `${pen ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)} `;
            pen = true;
        });
        return d;
    }

    let labels = $derived.by(() => {
        if (n < 2) return [];
        const count = Math.max(2, Math.min(6, Math.floor(plotW / 110)));
        return Array.from({ length: count }, (_, k) => Math.round((k / (count - 1)) * (n - 1)));
    });

    const clock = (ms: number) =>
        range === "7d"
            ? new Date(ms).toLocaleDateString(undefined, { weekday: "short", day: "numeric" })
            : new Date(ms).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

    const full = (ms: number) => new Date(ms).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

    function move(e: PointerEvent) {
        if (!svg || n === 0) return;
        const px = e.clientX - svg.getBoundingClientRect().left;
        if (px < PAD.left - 10 || px > width - PAD.right + 10) {
            hover = null;
            return;
        }
        const i = Math.round(((px - PAD.left) / plotW) * (n - 1));
        hover = Math.min(n - 1, Math.max(0, i));
    }

    let tipLeft = $derived(hover === null ? 0 : x(hover));
    let flip = $derived(hover !== null && x(hover) > width * 0.6);
    let chip = $derived(threshold ? threshold.label.length * 6.6 + 14 : 0);
</script>

<section class="chart">
    <button class="head" onclick={() => (open = !open)} aria-expanded={open}>
        <span class="title">{title}</span>
        {#if series.length > 1}
            <span class="legend">
                {#each series as s (s.name)}
                    <span><i style="background: {s.color}"></i>{s.name}</span>
                {/each}
            </span>
        {/if}
        <ChevronDown size={18} class={open ? "" : "shut"} />
    </button>

    {#if open}
        <div class="plot" bind:clientWidth={width}>
            {#if !hasData}
                <p class="none" style="height: {height}px">No data in this range yet.</p>
            {:else}
                <svg bind:this={svg} {width} {height} onpointermove={move} onpointerdown={move} onpointerleave={() => (hover = null)}>
                    {#each scale.ticks as t}
                        <line class="grid" x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} />
                        <text class="ylab" x={PAD.left - 8} y={y(t) + 4} text-anchor="end">{format(t)}</text>
                    {/each}

                    {#each labels as i}
                        <text class="xlab" x={x(i)} y={height - 8} text-anchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}>
                            {clock(times[i]!)}
                        </text>
                    {/each}

                    {#if threshold}
                        <line class="limit" x1={PAD.left} x2={width - PAD.right} y1={y(threshold.value)} y2={y(threshold.value)} />
                        <rect
                            class="chip"
                            x={PAD.left + plotW / 2 - chip / 2}
                            y={y(threshold.value) - 10}
                            width={chip}
                            height="20"
                            rx="4"
                        />
                        <text class="chiptext" x={PAD.left + plotW / 2} y={y(threshold.value) + 4} text-anchor="middle">
                            {threshold.label}
                        </text>
                    {/if}

                    {#each series as s (s.name)}
                        <path d={pathOf(s.values)} fill="none" stroke={s.color} stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
                        {#each s.values as v, i}
                            {#if v !== null && s.values[i - 1] == null && s.values[i + 1] == null}
                                <circle cx={x(i)} cy={y(v)} r="2.5" fill={s.color} />
                            {/if}
                        {/each}
                    {/each}

                    {#if hover !== null}
                        <line class="cross" x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + plotH} />
                        {#each series as s (s.name)}
                            {@const v = s.values[hover]}
                            {#if v !== null && v !== undefined}
                                <circle cx={x(hover)} cy={y(v)} r="4.5" fill={s.color} stroke="var(--surface)" stroke-width="2" />
                            {/if}
                        {/each}
                    {/if}
                </svg>

                {#if hover !== null}
                    <div class="tip" class:flip style="left: {tipLeft}px; top: {PAD.top}px">
                        <div class="when">{full(times[hover]!)}</div>
                        {#each series as s (s.name)}
                            {@const v = s.values[hover]}
                            <div class="line">
                                <i style="background: {s.color}"></i>
                                <span>{s.name}</span>
                                <strong>{v === null || v === undefined ? "no data" : format(v)}</strong>
                            </div>
                        {/each}
                    </div>
                {/if}
            {/if}
        </div>
    {/if}
</section>

<style>
    .chart {
        margin-bottom: 1rem;
        border: 1px solid var(--line);
        border-radius: 6px;
        background: var(--surface);
        overflow: hidden;
    }

    .head {
        display: flex;
        align-items: center;
        gap: 1rem;
        width: 100%;
        padding: 0.7rem 1rem;
        border: 0;
        background: var(--surface-2);
        color: var(--fg);
        font: inherit;
        text-align: left;
        cursor: pointer;
    }

    .title {
        font-size: 1.05rem;
        font-weight: 600;
    }

    .legend {
        display: flex;
        flex-wrap: wrap;
        gap: 0.9rem;
        margin-left: auto;
        color: var(--muted);
        font-size: 0.85rem;
    }

    .legend span,
    .line {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
    }

    .legend i,
    .line i {
        width: 10px;
        height: 10px;
        border-radius: 50%;
    }

    .head :global(svg) {
        flex: none;
        margin-left: auto;
        color: var(--muted);
        transition: transform 0.15s;
    }

    .legend + :global(svg) {
        margin-left: 0;
    }

    .head :global(svg.shut) {
        transform: rotate(-90deg);
    }

    .plot {
        position: relative;
        padding: 0.25rem 0 0;
    }

    svg {
        display: block;
        touch-action: pan-y;
        user-select: none;
    }

    .none {
        display: grid;
        place-items: center;
        margin: 0;
        color: var(--muted);
    }

    .grid {
        stroke: var(--hover);
    }

    .ylab,
    .xlab {
        fill: var(--muted);
        font-size: 11px;
    }

    .limit {
        stroke: #f0b429;
        stroke-width: 1.5;
    }

    .chip {
        fill: #3a3326;
    }

    .chiptext {
        fill: #f0b429;
        font-size: 11px;
    }

    .cross {
        stroke: rgba(255, 255, 255, 0.35);
        stroke-dasharray: 3 3;
    }

    .tip {
        position: absolute;
        z-index: 2;
        min-width: 150px;
        margin-left: 14px;
        padding: 0.55rem 0.7rem;
        border: 1px solid var(--line);
        border-radius: 6px;
        background: rgba(20, 20, 20, 0.96);
        font-size: 0.85rem;
        pointer-events: none;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
    }

    .tip.flip {
        margin-left: -14px;
        transform: translateX(-100%);
    }

    .when {
        margin-bottom: 0.3rem;
        color: var(--muted);
        font-size: 0.78rem;
    }

    .line {
        display: flex;
        width: 100%;
    }

    .line span {
        flex: 1;
        color: var(--muted);
    }

    .line strong {
        margin-left: 0.8rem;
        font-variant-numeric: tabular-nums;
    }
</style>
