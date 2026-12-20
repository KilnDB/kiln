<script lang="ts">
    import { KeyRound, RefreshCw, Trash2 } from "lucide-svelte";
    import { api, errMsg, fmtDate, type ApiKeyInfo } from "#lib/api.ts";
    import { confirmDialog } from "#lib/confirm.svelte.ts";

    let {
        keys,
        oncreated,
        onchange,
    }: { keys: ApiKeyInfo[]; oncreated: (secret: string) => void; onchange: () => void } = $props();

    let busy = $state(false);
    let error = $state("");

    async function create(replacing?: ApiKeyInfo) {
        busy = true;
        error = "";
        try {
            const made = await api<{ key: ApiKeyInfo & { secret: string } }>("/auth/api-keys", {
                method: "POST",
                json: { name: "Stream key", scopes: ["user:ingests"] },
            });
            oncreated(made.key.secret);

            if (replacing) {
                try {
                    await api(`/auth/api-keys/${replacing.id}`, { method: "DELETE" });
                } catch (e) {
                    error = `The new key works, but the old one couldn't be removed: ${errMsg(e)}`;
                }
            }
            onchange();
        } catch (e) {
            error = errMsg(e);
        } finally {
            busy = false;
        }
    }

    async function reset(key: ApiKeyInfo) {
        const ok = await confirmDialog({
            title: "Reset your stream key?",
            message: "You get a new key and the old one stops working straight away. Paste the new one into OBS.",
            confirmLabel: "Reset key",
            danger: true,
        });
        if (ok) await create(key);
    }

    async function revoke(key: ApiKeyInfo) {
        const ok = await confirmDialog({
            title: "Revoke this stream key?",
            message: "Anything streaming with it stops working.",
            confirmLabel: "Revoke",
            danger: true,
        });
        if (!ok) return;

        error = "";
        try {
            await api(`/auth/api-keys/${key.id}`, { method: "DELETE" });
            onchange();
        } catch (e) {
            error = errMsg(e);
        }
    }
</script>

<section class="panel">
    <h2>Stream key</h2>
    <p class="note">
        Your key to stream with. It's an API key that can only start a stream, nothing else, so it can't touch your
        databases, apps or files.
    </p>

    {#if error}<div class="alert">{error}</div>{/if}

    {#if keys.length === 0}
        <button class="btn" disabled={busy} onclick={() => create()}>
            <KeyRound size={16} /> {busy ? "Creating…" : "Create stream key"}
        </button>
    {:else}
        <div class="list">
            {#each keys as k (k.id)}
                <div class="row">
                    <div class="who">
                        <strong>{k.name}</strong>
                        <code>{k.prefix}…</code>
                        <small>{k.last_used_at ? `last used ${fmtDate(k.last_used_at)}` : "never used"}</small>
                    </div>
                    <button class="btn ghost sm" disabled={busy} onclick={() => reset(k)}>
                        <RefreshCw size={14} /> Reset
                    </button>
                    <button class="btn danger sm" disabled={busy} onclick={() => revoke(k)}>
                        <Trash2 size={14} /> Revoke
                    </button>
                </div>
            {/each}
        </div>
        <p class="note">
            A key is only shown once, when you make it. If you've lost it, reset it to get a new one.
        </p>
    {/if}
</section>

<style>
    .list {
        display: grid;
        gap: 0.6rem;
        margin-top: 0.75rem;
    }

    .row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.6rem;
        padding: 0.7rem 1rem;
        border: 1px solid var(--line);
        border-radius: 14px;
    }

    .who {
        display: flex;
        flex: 1;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 0.2rem 0.8rem;
        min-width: 200px;
    }

    code,
    small {
        color: var(--muted);
    }
</style>
