<script lang="ts">
    import { ArrowLeft, ArrowRight, Check } from "lucide-svelte";
    import { fmtBytes, type MigrationSource } from "#lib/api.ts";
    import DbLogo from "#lib/components/logos/DbLogo.svelte";
    import Railway from "#lib/components/logos/Railway.svelte";

    let {
        source,
        starting = false,
        error = "",
        onback,
        onstart,
    }: { source: MigrationSource; starting?: boolean; error?: string; onback: () => void; onstart: () => void } = $props();

    const NAMES = { postgres: "PostgreSQL", mysql: "MySQL", mongo: "MongoDB", redis: "Redis" } as const;
</script>

<section class="panel">
    <div class="ok"><Check size={18} /> Found it, and it's online</div>

    <div class="flow">
        <span class="chip"><Railway size={24} /> Railway</span>
        <ArrowRight size={20} />
        <span class="chip"><DbLogo type={source.engine} size={24} /> Kiln</span>
    </div>

    <dl>
        <div><dt>Type</dt><dd>{NAMES[source.engine]} {source.version}</dd></div>
        <div><dt>Size</dt><dd>{fmtBytes(source.size_bytes)}</dd></div>
        <div><dt>Contains</dt><dd>{source.items.toLocaleString()} {source.items_label}</dd></div>
        <div><dt>New database</dt><dd class="name">{source.next_name}</dd></div>
    </dl>

    <p class="note">
        Kiln only reads from your Railway database. The copy runs on our servers, so you can leave this page and it keeps
        going. Big databases take a while.
    </p>

    {#if error}<div class="alert">{error}</div>{/if}

    <div class="actions">
        <button class="btn ghost" onclick={onback} disabled={starting}><ArrowLeft size={16} /> Back</button>
        <button class="btn" onclick={onstart} disabled={starting}>
            {starting ? "Starting…" : "Start migration"} <ArrowRight size={16} />
        </button>
    </div>
</section>

<style>
    .ok {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        margin-bottom: 1.25rem;
        color: #2f9e4a;
        font-weight: 700;
    }

    .flow {
        display: flex;
        align-items: center;
        gap: 0.9rem;
        margin-bottom: 1.25rem;
        color: var(--muted);
    }

    .chip {
        display: inline-flex;
        align-items: center;
        gap: 0.55rem;
        padding: 0.5rem 0.9rem;
        border: 1px solid var(--line);
        border-radius: 12px;
        background: var(--hover);
        color: var(--fg);
        font-weight: 700;
    }

    dl {
        display: grid;
        gap: 0.7rem;
        margin: 0 0 1.25rem;
    }

    dl div {
        display: grid;
        grid-template-columns: 130px 1fr;
        gap: 1rem;
    }

    dt {
        color: var(--muted);
    }

    dd {
        margin: 0;
        font-weight: 600;
    }

    .name {
        color: var(--accent);
    }

    .actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 0.75rem;
        margin-top: 1.25rem;
    }
</style>
