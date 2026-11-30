<script lang="ts">
    import { untrack } from "svelte";
    import { ArrowRight, GitMerge, Search } from "lucide-svelte";
    import { api, errMsg } from "#lib/api.ts";
    import { confirmDialog } from "#lib/confirm.svelte.ts";

    type Side = {
        id: string;
        username: string;
        avatar_url: string | null;
        role: string | null;
        providers: string[];
        counts: { databases: number; apps: number; files: number; keys: number };
    };
    type Preview = { into: Side; from: Side; problems: string[] };
    type Hit = { id: string; username: string; avatar_url: string | null };

    let {
        target,
        onmerged,
    }: { target: { id: string; username: string }; onmerged: () => void } = $props();

    let q = $state("");
    let hits = $state<Hit[]>([]);
    let preview = $state<Preview | null>(null);
    let busy = $state(false);
    let error = $state("");
    let done = $state("");

    const NAMES: Record<string, string> = { github: "GitHub", codeberg: "Codeberg" };

    $effect(() => {
        const text = q.trim();
        if (text.length < 2) {
            hits = [];
            return;
        }
        const timer = setTimeout(
            () =>
                untrack(async () => {
                    try {
                        const r = await api<{ users: Hit[] }>(`/admin/users?q=${encodeURIComponent(text)}&limit=6`);
                        hits = r.users.filter((u) => u.id !== target.id);
                    } catch (e) {
                        error = errMsg(e);
                    }
                }),
            250,
        );
        return () => clearTimeout(timer);
    });

    async function pick(h: Hit) {
        error = "";
        done = "";
        try {
            preview = (await api<{ preview: Preview }>(`/admin/users/${target.id}/merge-preview?from=${h.id}`)).preview;
            hits = [];
            q = "";
        } catch (e) {
            error = errMsg(e);
        }
    }

    const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

    async function merge() {
        if (!preview || preview.problems.length > 0) return;
        const { from, into } = preview;

        const ok = await confirmDialog({
            title: `Merge @${from.username} into @${into.username}?`,
            message:
                `Their ${plural(from.counts.databases, "database")}, ${plural(from.counts.apps, "app")}, ` +
                `${plural(from.counts.files, "file")} and ${plural(from.counts.keys, "API key")} move to @${into.username}, ` +
                `and they'll be able to log in with ${from.providers.map((p) => NAMES[p] ?? p).join(" and ")} as @${into.username}. ` +
                `@${from.username} is then deleted. This can't be undone.`,
            confirmLabel: "Merge accounts",
            danger: true,
        });
        if (!ok) return;

        busy = true;
        error = "";
        try {
            const r = await api<{ renamed: string[] }>(`/admin/users/${target.id}/merge`, {
                method: "POST",
                json: { from: from.id, confirm: from.username },
            });
            done =
                `Merged @${from.username} into @${into.username}.` +
                (r.renamed.length ? ` Renamed to avoid clashes: ${r.renamed.join(", ")}.` : "");
            preview = null;
            onmerged();
        } catch (e) {
            error = errMsg(e);
        } finally {
            busy = false;
        }
    }
</script>

<div class="card">
    <p class="note">
        If someone logged in with another provider and got a second account, search for it here. Everything it has is
        moved into @{target.username}.
    </p>

    {#if error}<div class="alert">{error}</div>{/if}
    {#if done}<div class="alert ok">{done}</div>{/if}

    {#if !preview}
        <label class="search">
            <Search size={15} />
            <input bind:value={q} placeholder="Find the other account" spellcheck="false" autocomplete="off" />
        </label>

        {#if hits.length > 0}
            <ul class="hits">
                {#each hits as h (h.id)}
                    <li>
                        <button type="button" onclick={() => pick(h)}>
                            {#if h.avatar_url}<img src={h.avatar_url} alt="" />{/if}
                            <span>{h.username}</span>
                        </button>
                    </li>
                {/each}
            </ul>
        {/if}
    {:else}
        <div class="flow">
            {#each [preview.from, preview.into] as s, i (s.id)}
                <div class="who">
                    {#if s.avatar_url}<img src={s.avatar_url} alt="" />{/if}
                    <strong>@{s.username}</strong>
                    <small>{s.providers.map((p) => NAMES[p] ?? p).join(", ") || "no logins"}</small>
                    <small>
                        {plural(s.counts.databases, "database")} · {plural(s.counts.apps, "app")} ·
                        {plural(s.counts.files, "file")}
                    </small>
                </div>
                {#if i === 0}<ArrowRight size={20} class="arrow" />{/if}
            {/each}
        </div>

        {#if preview.problems.length > 0}
            <div class="alert">
                {#each preview.problems as p}<div>{p}</div>{/each}
            </div>
        {/if}

        <div class="row">
            <button class="btn danger" disabled={busy || preview.problems.length > 0} onclick={merge}>
                <GitMerge size={16} /> {busy ? "Merging…" : `Merge into @${preview.into.username}`}
            </button>
            <button class="btn ghost" disabled={busy} onclick={() => (preview = null)}>Pick another</button>
        </div>
    {/if}
</div>

<style>
    .ok {
        border-color: rgba(143, 214, 148, 0.45);
        color: #2f9e4a;
    }

    .search {
        position: relative;
        display: block;
    }

    .search :global(svg) {
        position: absolute;
        top: 50%;
        left: 0.8rem;
        transform: translateY(-50%);
        color: var(--muted);
    }

    .search input {
        width: 100%;
        padding-left: 2.2rem;
    }

    .hits {
        margin: 0.5rem 0 0;
        padding: 0;
        overflow: hidden;
        border: 1px solid var(--line);
        border-radius: 12px;
        list-style: none;
    }

    .hits button {
        display: flex;
        align-items: center;
        gap: 0.6rem;
        width: 100%;
        padding: 0.55rem 0.8rem;
        border: 0;
        border-bottom: 1px solid var(--line);
        background: transparent;
        color: var(--fg);
        font: inherit;
        text-align: left;
        cursor: pointer;
    }

    .hits li:last-child button {
        border-bottom: 0;
    }

    .hits button:hover {
        background: var(--hover);
    }

    .hits img,
    .who img {
        width: 28px;
        height: 28px;
        border-radius: 50%;
    }

    .flow {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        margin-bottom: 1rem;
    }

    .who {
        display: grid;
        flex: 1;
        justify-items: center;
        gap: 0.2rem;
        min-width: 0;
        padding: 0.8rem;
        border: 1px solid var(--line);
        border-radius: 14px;
        text-align: center;
    }

    .who img {
        width: 44px;
        height: 44px;
    }

    small {
        color: var(--muted);
    }
</style>
