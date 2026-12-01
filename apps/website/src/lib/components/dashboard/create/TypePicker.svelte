<script lang="ts">
    import type { DbType } from "#lib/api.ts";
    import DbLogo from "#lib/components/logos/DbLogo.svelte";

    let { value = $bindable<DbType>("postgres") }: { value?: DbType } = $props();

    const TYPES = [
        { value: "postgres", label: "PostgreSQL", blurb: "The reliable relational default" },
        { value: "mysql", label: "MySQL", blurb: "Relational, supported everywhere" },
        { value: "mongo", label: "MongoDB", blurb: "Flexible JSON documents" },
        { value: "redis", label: "Redis", blurb: "Fast key-value store and cache" },
        { value: "clickhouse", label: "ClickHouse", blurb: "Analytics on huge tables" },
        { value: "sqlite", label: "SQLite", blurb: "A tiny file-based SQL database" },
    ] as const;

    const NOTES: Partial<Record<DbType, string>> = {
        sqlite: "SQLite is reached through the query console and the API, not directly from the internet.",
        mysql: "MySQL uses more memory, and its first start can take up to a minute.",
        clickhouse: "ClickHouse uses more memory and is reached over HTTP. Its first start can take a little while.",
    };
</script>

<div class="grid" role="radiogroup" aria-label="Database type">
    {#each TYPES as t (t.value)}
        <label class="card" class:on={value === t.value}>
            <input type="radio" name="dbtype" value={t.value} bind:group={value} />
            <span class="icon"><DbLogo type={t.value} size={26} /></span>
            <span class="text">
                <strong>{t.label}</strong>
                <small>{t.blurb}</small>
            </span>
        </label>
    {/each}
</div>

{#if NOTES[value]}<p class="note">{NOTES[value]}</p>{/if}

<style>
    .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
        gap: 0.75rem;
    }

    .card {
        position: relative;
        display: flex;
        align-items: center;
        gap: 0.85rem;
        padding: 0.9rem 1rem;
        border: 2px solid var(--line);
        border-radius: 16px;
        cursor: pointer;
        transition: border-color 0.2s, background 0.2s, transform 0.2s;
    }

    .card:hover {
        border-color: var(--accent-2);
        transform: translateY(-2px);
    }

    .card.on {
        border-color: var(--accent);
        background: rgba(240, 198, 133, 0.08);
    }

    input {
        position: absolute;
        opacity: 0;
        pointer-events: none;
    }

    .card:has(input:focus-visible) {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
    }

    .icon {
        display: grid;
        flex: none;
        place-items: center;
        width: 46px;
        height: 46px;
        border: 2px solid var(--line);
        border-radius: 12px;
        background: rgba(255, 255, 255, 0.03);
        transition: transform 0.25s;
    }

    .card:hover .icon,
    .card.on .icon {
        transform: scale(1.08);
    }

    .text {
        display: grid;
        min-width: 0;
    }

    small {
        color: var(--muted);
    }

    @media (prefers-reduced-motion: reduce) {
        .card,
        .icon {
            transition: none;
        }
    }
</style>
