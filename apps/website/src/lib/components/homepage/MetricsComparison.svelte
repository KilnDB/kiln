<script lang="ts">
    import { content } from "#lib/content.js";
    import Logo from "#lib/components/logos/Logo.svelte";

    const m = content.metrics;
</script>

<section class="metrics" id="metrics">
    <div class="inner">
        <h2>{m.title}</h2>
        <p class="intro">{m.intro}</p>

        <div class="scroll" tabindex="0" role="region" aria-label={m.title}>
            <table>
                <caption class="sr">{m.title}</caption>
                <thead>
                    <tr>
                        <th scope="col" class="corner"><span class="sr">Feature</span></th>
                        {#each m.columns as col, i}
                            <th scope="col" class:kiln={i === 0}>
                                <span class="brand" role="img" aria-label={col.name} title={col.name}>
                                    {#if col.logo}<Logo name={col.logo} size={30} />{/if}
                                    {#if col.showName || !col.logo}<span class="name">{col.name}</span>{/if}
                                </span>
                            </th>
                        {/each}
                    </tr>
                </thead>
                <tbody>
                    {#each m.rows as row}
                        <tr>
                            <th scope="row">{row.label}</th>
                            {#each row.values as value, i}
                                <td class:kiln={i === 0}>{value}</td>
                            {/each}
                        </tr>
                    {/each}
                </tbody>
            </table>
        </div>

        <p class="note">{m.note}</p>
        <p class="note">
            Sources:
            {#each m.sources as s, i}
                <a href={s.href} target="_blank" rel="noopener">{s.label}</a>{i < m.sources.length - 1 ? ", " : ""}
            {/each}
        </p>
    </div>
</section>

<style>
    .metrics {
        padding: 4rem clamp(1.25rem, 4vw, 3rem);
    }

    .inner {
        max-width: 1100px;
        margin: 0 auto;
    }

    h2 {
        margin: 0 0 0.5rem;
        font-family: var(--font-display);
        font-weight: 400;
        font-size: clamp(2.4rem, 6vw, 3.6rem);
        line-height: 1;
    }

    .intro {
        margin: 0 0 1.75rem;
        color: var(--muted);
    }

    .scroll {
        overflow-x: auto;
        padding-bottom: 0.5rem;
    }

    table {
        width: 100%;
        min-width: 820px;
        border-collapse: separate;
        border-spacing: 0;
        text-align: left;
    }

    th,
    td {
        padding: 0.9rem 1rem;
        border-bottom: 1px solid var(--line);
        vertical-align: top;
    }

    thead th {
        vertical-align: middle;
        font-weight: 600;
        color: var(--muted);
    }

    tbody th {
        position: sticky;
        left: 0;
        z-index: 1;
        width: 170px;
        background: var(--bg);
        font-weight: 600;
    }

    td {
        color: var(--muted);
    }

    .brand {
        display: inline-flex;
        align-items: center;
        gap: 0.6rem;
        color: var(--fg);
    }

    .name {
        font-size: 1.05rem;
        font-weight: 600;
    }

    th.kiln,
    td.kiln {
        border-left: 2px solid var(--accent-2);
        border-right: 2px solid var(--accent-2);
        background: rgba(240, 198, 133, 0.07);
        color: var(--fg);
    }

    thead th.kiln {
        border-top: 2px solid var(--accent-2);
        border-radius: 16px 16px 0 0;
    }

    thead th.kiln .name {
        color: var(--accent);
        font-family: var(--font-display);
        font-size: 1.7rem;
        font-weight: 400;
        line-height: 1;
    }

    tbody tr:last-child td.kiln {
        border-bottom: 2px solid var(--accent-2);
        border-radius: 0 0 16px 16px;
    }

    tbody tr:last-child th,
    tbody tr:last-child td {
        border-bottom: 0;
    }

    tbody tr:last-child td.kiln {
        border-bottom: 2px solid var(--accent-2);
    }

    .note {
        margin: 1.25rem 0 0;
        font-size: 0.9rem;
        color: var(--muted);
    }

    .note a {
        color: var(--accent);
    }

    .sr {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip: rect(0 0 0 0);
        white-space: nowrap;
    }
</style>
