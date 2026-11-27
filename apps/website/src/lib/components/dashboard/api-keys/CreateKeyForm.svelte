<script lang="ts">
    import { KeyRound } from "lucide-svelte";
    import { api, errMsg, type ApiKeyInfo, type ScopeInfo } from "#lib/api.ts";
    import ScopePicker from "./ScopePicker.svelte";

    let {
        scopes,
        full = false,
        oncreated,
    }: {
        scopes: ScopeInfo[];
        full?: boolean;
        oncreated: (key: ApiKeyInfo & { secret: string }) => void;
    } = $props();

    let name = $state("");
    let selected = $state<string[]>([]);
    let busy = $state(false);
    let error = $state("");

    let ready = $derived(name.trim().length > 0 && selected.length > 0 && !full);

    async function create(e: SubmitEvent) {
        e.preventDefault();
        busy = true;
        error = "";
        try {
            const r = await api<{ key: ApiKeyInfo & { secret: string } }>("/auth/api-keys", {
                method: "POST",
                json: { name: name.trim(), scopes: selected },
            });
            name = "";
            selected = [];
            oncreated(r.key);
        } catch (err) {
            error = errMsg(err);
        } finally {
            busy = false;
        }
    }
</script>

<form class="panel" onsubmit={create}>
    <h2>New key</h2>
    <p class="note">Give each key only the scopes it needs. If one leaks, it can only reach those areas.</p>

    {#if error}<div class="alert">{error}</div>{/if}

    <label class="field">
        <span>Name</span>
        <input bind:value={name} placeholder="deploy script" maxlength="40" autocomplete="off" spellcheck="false" />
    </label>

    <div class="gap"></div>
    <ScopePicker {scopes} bind:selected />

    <div class="actions">
        {#if full}<span class="note">You've reached the limit, revoke a key to make another.</span>{/if}
        <button class="btn" disabled={!ready || busy}>
            <KeyRound size={16} /> {busy ? "Creating…" : "Create key"}
        </button>
    </div>
</form>

<style>
    .gap {
        height: 1.1rem;
    }

    .actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-end;
        gap: 1rem;
        margin-top: 1.25rem;
    }
</style>
