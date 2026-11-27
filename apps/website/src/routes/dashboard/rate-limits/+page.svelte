<script lang="ts">
    import { onMount } from "svelte";
    import { api, errMsg } from "#lib/api.ts";

    type Row = {
        id: string;
        label: string;
        description: string;
        limit: number;
        used: number;
        remaining: number;
        resets_in: number;
    };

    let rows = $state<Row[] | null>(null);
    let error = $state("");

    async function load() {
        try {
            rows = (await api<{ limits: Row[] }>("/rate-limits")).limits;
            error = "";
        } catch (e) {
            error = errMsg(e);
        }
    }

    onMount(() => {
        void load();
        const timer = setInterval(() => {
            if (!document.hidden) void load();
        }, 4000);
        return () => clearInterval(timer);
    });

    const pct = (r: Row) => Math.min(100, (r.used / r.limit) * 100);
</script>

<div class="page-head">
    <div>
        <h1>Rate limits</h1>
        <p class="sub">How many requests you can make per minute. Each limit starts over when its minute ends.</p>
    </div>
</div>

{#if error}<div class="alert">{error}</div>{/if}

<section class="panel">
    {#if !rows}
        <p class="note">Loading…</p>
    {:else}
        {#each rows as r (r.id)}
            <div class="meter">
                <div class="top">
                    <span>
                        <strong>{r.label}</strong>
                        <small>{r.description}</small>
                    </span>
                    <span class="muted">
                        {r.used} of {r.limit}
                        {#if r.used > 0}· resets in {r.resets_in}s{/if}
                    </span>
                </div>
                <div class="bar"><div class="fill" class:hot={pct(r) >= 85} style="width: {pct(r)}%"></div></div>
            </div>
        {/each}
    {/if}
</section>

<section class="panel">
    <h2>In your code</h2>
    <p class="note">
        Every API response says where you stand, and a request over the limit gets a <code>429</code> with the number of
        seconds to wait:
    </p>
    <pre class="code">X-RateLimit-Limit: 240
X-RateLimit-Remaining: 231
X-RateLimit-Reset: 42        # seconds until it starts over

HTTP/1.1 429 Too Many Requests
Retry-After: 12</pre>
    <p class="note">
        Wait that many seconds before trying again. If you do batch work, spread it out, and use one login for scripts so
        they share a limit.
    </p>
</section>

<style>
    .meter + .meter {
        margin-top: 1.1rem;
    }

    .top {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        justify-content: space-between;
        gap: 0.25rem 1rem;
        margin-bottom: 0.4rem;
    }

    small {
        display: block;
        color: var(--muted);
    }

    .muted {
        color: var(--muted);
        font-size: 0.9rem;
    }

    .bar {
        height: 10px;
        overflow: hidden;
        border: 1px solid var(--line);
        border-radius: 999px;
        background: var(--bg);
    }

    .fill {
        height: 100%;
        background: var(--accent);
        transition: width 0.4s;
    }

    .fill.hot {
        background: #e5675d;
    }
</style>
