<script lang="ts">
    import { ArrowRight, Check, Eye, EyeOff, X } from "lucide-svelte";
    import Railway from "#lib/components/logos/Railway.svelte";

    let {
        url = $bindable(""),
        checking = false,
        failed = null,
        error = "",
        oncheck,
    }: {
        url?: string;
        checking?: boolean;
        failed?: "online" | "type" | null;
        error?: string;
        oncheck: () => void;
    } = $props();

    let show = $state(false);

    function submit(e: SubmitEvent) {
        e.preventDefault();
        if (url.trim() && !checking) oncheck();
    }

    const lineStatus = (line: "online" | "type") =>
        checking ? "spin" : failed === line ? "bad" : "idle";
</script>

<form class="panel" onsubmit={submit}>
    <div class="top">
        <span class="logo"><Railway size={26} /></span>
        <div>
            <h2>Move a database from Railway</h2>
            <p class="note">Paste its public database URL and Kiln copies everything across. Your Railway database isn't changed.</p>
        </div>
    </div>

    <label class="field">
        <span>Database URL</span>
        <div class="input">
            <input
                type={show ? "text" : "password"}
                bind:value={url}
                placeholder="postgresql://postgres:…@….proxy.rlwy.net:12345/railway"
                autocomplete="off"
                spellcheck="false"
            />
            <button type="button" class="eye" aria-label={show ? "Hide" : "Show"} onclick={() => (show = !show)}>
                {#if show}<EyeOff size={16} />{:else}<Eye size={16} />{/if}
            </button>
        </div>
    </label>

    <details class="help">
        <summary>Where do I find it?</summary>
        <p class="note">
            In Railway, open the database, then its <strong>Variables</strong> tab and copy the one ending in
            <code>PUBLIC_URL</code> (<code>DATABASE_PUBLIC_URL</code> for Postgres, <code>MYSQL_PUBLIC_URL</code>,
            <code>MONGO_PUBLIC_URL</code> or <code>REDIS_PUBLIC_URL</code>). The <strong>Connect</strong> tab shows it too.
            Use the public one: the private <code>.railway.internal</code> address only works inside Railway.
        </p>
    </details>

    <ul class="checks" aria-live="polite">
        {#each [{ id: "online", label: "The database is online" }, { id: "type", label: "It's a Railway database" }] as c (c.id)}
            {@const s = lineStatus(c.id as "online" | "type")}
            <li class={s}>
                <span class="mark">
                    {#if s === "spin"}<span class="spin"></span>{:else if s === "bad"}<X size={13} />{:else}<Check size={13} />{/if}
                </span>
                {c.label}
            </li>
        {/each}
    </ul>

    {#if error}<div class="alert">{error}</div>{/if}

    <div class="actions">
        <button class="btn" disabled={!url.trim() || checking}>
            {checking ? "Checking…" : "Check the database"} <ArrowRight size={16} />
        </button>
    </div>
</form>

<style>
    .top {
        display: flex;
        align-items: flex-start;
        gap: 1rem;
        margin-bottom: 1.25rem;
    }

    .top h2 {
        margin: 0 0 0.2rem;
    }

    .logo {
        display: grid;
        flex: none;
        place-items: center;
        width: 48px;
        height: 48px;
        border: 1px solid var(--line);
        border-radius: 14px;
    }

    .input {
        position: relative;
    }

    .input input {
        width: 100%;
        padding-right: 2.8rem;
        font-family: ui-monospace, monospace;
        font-size: 0.9rem;
    }

    .eye {
        position: absolute;
        top: 50%;
        right: 0.5rem;
        display: grid;
        place-items: center;
        width: 32px;
        height: 32px;
        border: 0;
        border-radius: 8px;
        background: transparent;
        color: var(--muted);
        cursor: pointer;
        transform: translateY(-50%);
    }

    .eye:hover {
        background: var(--hover);
        color: var(--fg);
    }

    .help {
        margin-top: 0.75rem;
        color: var(--muted);
        font-size: 0.9rem;
    }

    .help summary {
        cursor: pointer;
    }

    .checks {
        display: grid;
        gap: 0.5rem;
        margin: 1.25rem 0 0;
        padding: 0;
        list-style: none;
    }

    .checks li {
        display: flex;
        align-items: center;
        gap: 0.7rem;
        color: var(--muted);
    }

    .mark {
        display: grid;
        place-items: center;
        width: 22px;
        height: 22px;
        border: 2px solid var(--line);
        border-radius: 50%;
    }

    .checks li.bad {
        color: #e5675d;
    }

    .checks li.bad .mark {
        border-color: #e5675d;
        color: #e5675d;
    }

    .checks li.idle .mark {
        color: transparent;
    }

    .spin {
        width: 10px;
        height: 10px;
        border: 2px solid var(--accent);
        border-top-color: transparent;
        border-radius: 50%;
        animation: turn 0.8s linear infinite;
    }

    @keyframes turn {
        to {
            transform: rotate(360deg);
        }
    }

    .actions {
        display: flex;
        justify-content: flex-end;
        margin-top: 1.25rem;
    }

    @media (prefers-reduced-motion: reduce) {
        .spin {
            animation: none;
        }
    }
</style>
