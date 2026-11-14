<script lang="ts">
    import { untrack } from "svelte";
    import { page } from "$app/state";
    import ActivityIcon from "#lib/components/dashboard/ActivityIcon.svelte";
    import Select from "#lib/components/Select.svelte";
    import { auth } from "../../../lib/auth.svelte";
    import { api, errMsg, fmtDateTime, type ActivityEntry } from "../../../lib/api";

    type Range = "24h" | "7d" | "30d" | "90d" | "1y" | "custom";

    const RANGES: { value: Range; label: string }[] = [
        { value: "24h", label: "24 hours" },
        { value: "7d", label: "Week" },
        { value: "30d", label: "Month" },
        { value: "90d", label: "3 months" },
        { value: "1y", label: "Year" },
        { value: "custom", label: "Custom" },
    ];

    const CATEGORIES = [
        { value: "all", label: "Everything" },
        { value: "logins", label: "Sign-ins" },
        { value: "databases", label: "Databases" },
        { value: "apps", label: "Apps" },
        { value: "uploads", label: "Uploads" },
    ];

    let range = $state<Range>("7d");
    let fromDate = $state("");
    let toDate = $state("");
    let category = $state(page.url.searchParams.get("category") ?? "all");

    let entries = $state<ActivityEntry[]>([]);
    let next = $state<string | null>(null);
    let span = $state<{ from: string; to: string } | null>(null);
    let loading = $state(true);
    let error = $state("");
    let seq = 0;

    function buildQuery(before?: string | null) {
        const q = new URLSearchParams();
        if (range === "custom") {
            if (fromDate) q.set("from", new Date(`${fromDate}T00:00:00`).toISOString());
            if (toDate) {
                const end = new Date(`${toDate}T00:00:00`);
                end.setDate(end.getDate() + 1);
                q.set("to", end.toISOString());
            }
        } else {
            q.set("range", range);
        }
        if (category !== "all") q.set("category", category);
        if (before) q.set("before", before);
        q.set("limit", "50");
        return q.toString();
    }

    async function fetchPage(query: string, replace: boolean) {
        const mine = ++seq;
        loading = true;
        error = "";
        try {
            const r = await api<{ entries: ActivityEntry[]; next: string | null; from: string; to: string }>(
                `/activity?${query}`,
            );
            if (mine !== seq) return;
            entries = replace ? r.entries : [...entries, ...r.entries];
            next = r.next;
            span = { from: r.from, to: r.to };
        } catch (e) {
            if (mine === seq) error = errMsg(e);
        } finally {
            if (mine === seq) loading = false;
        }
    }

    /* reload whenever a filter changes */
    $effect(() => {
        const query = buildQuery();
        untrack(() => void fetchPage(query, true));
    });

    function more() {
        if (next) void fetchPage(buildQuery(next), false);
    }

    function dayLabel(iso: string) {
        const d = new Date(iso);
        const today = new Date();
        const yesterday = new Date();
        yesterday.setDate(today.getDate() - 1);
        if (d.toDateString() === today.toDateString()) return "Today";
        if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
        return d.toLocaleDateString(undefined, {
            weekday: "long",
            month: "short",
            day: "numeric",
            year: d.getFullYear() === today.getFullYear() ? undefined : "numeric",
        });
    }

    const clock = (iso: string) =>
        new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

    let groups = $derived.by(() => {
        const out: { label: string; items: ActivityEntry[] }[] = [];
        for (const e of entries) {
            const label = dayLabel(e.created_at);
            const last = out[out.length - 1];
            if (last && last.label === label) last.items.push(e);
            else out.push({ label, items: [e] });
        }
        return out;
    });
</script>

<div class="page-head">
    <div>
        <h1>Activity</h1>
        <p class="sub">Sign-ins and changes to your databases, apps and uploads. Only you can see this. We keep 12 months.</p>
    </div>
</div>

<section class="panel">
    <div class="chips">
        {#each RANGES as r (r.value)}
            <button class="chip" class:on={range === r.value} onclick={() => (range = r.value)}>{r.label}</button>
        {/each}
    </div>

    <div class="row" style="margin-top: 0.9rem">
        {#if range === "custom"}
            <label class="field">
                <span>From</span>
                <input type="date" bind:value={fromDate} />
            </label>
            <label class="field">
                <span>To</span>
                <input type="date" bind:value={toDate} />
            </label>
        {/if}
        <label class="field">
            <span>Show</span>
            <Select options={CATEGORIES} bind:value={category} label="Show" />
        </label>
    </div>

    {#if span}
        <p class="note" style="margin-top: 0.75rem">
            {fmtDateTime(span.from)} to {fmtDateTime(span.to)}
        </p>
    {/if}
</section>

{#if error}<div class="alert">{error}</div>{/if}

{#if loading && entries.length === 0}
    <p class="empty">Loading…</p>
{:else if entries.length === 0}
    <p class="empty">Nothing in this range.</p>
{:else}
    {#each groups as g (g.label)}
        <section class="panel">
            <h2>{g.label}</h2>
            {#each g.items as e (e.id)}
                <div class="entry">
                    <span class="ico" class:bad={e.kind === "app.failed"}><ActivityIcon kind={e.kind} size={16} /></span>
                    <div class="body">
                        {#if e.link}
                            <a class="msg" href={e.link}>{e.message}</a>
                        {:else}
                            <span class="msg">{e.message}</span>
                        {/if}
                        {#if e.extra}<span class="extra">{e.extra}</span>{/if}
                        {#if e.actor && e.actor !== auth.user?.login}
                            <span class="extra">by @{e.actor}{e.admin ? " (admin)" : ""}</span>
                        {/if}
                    </div>
                    <time title={fmtDateTime(e.created_at)}>{clock(e.created_at)}</time>
                </div>
            {/each}
        </section>
    {/each}

    {#if next}
        <button class="btn ghost" disabled={loading} onclick={more}>{loading ? "Loading…" : "Load more"}</button>
    {/if}
{/if}

<style>
    .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
    }

    .chip {
        padding: 0.4rem 0.9rem;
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

    .entry {
        display: flex;
        align-items: flex-start;
        gap: 0.75rem;
        padding: 0.65rem 0;
        border-top: 1px solid var(--line);
    }

    .entry:first-of-type {
        border-top: 0;
    }

    .ico {
        display: grid;
        flex: none;
        place-items: center;
        width: 32px;
        height: 32px;
        border: 2px solid var(--line);
        border-radius: 50%;
        color: var(--accent);
    }

    .ico.bad {
        border-color: #ff8a80;
        color: #ff8a80;
    }

    .body {
        display: grid;
        flex: 1;
        gap: 0.15rem;
        min-width: 0;
    }

    .msg {
        color: var(--fg);
        font-weight: 600;
        text-decoration: none;
    }

    a.msg:hover {
        color: var(--accent);
    }

    .extra {
        overflow-wrap: anywhere;
        font-size: 0.85rem;
        color: var(--muted);
    }

    time {
        flex: none;
        font-size: 0.85rem;
        color: var(--muted);
    }
</style>
