<script lang="ts">
    import { onMount } from "svelte";
    import { Plus, X } from "lucide-svelte";
    import { api, errMsg } from "../../lib/api";

    let { dbId }: { dbId: string } = $props();

    let origins = $state<string[]>([]);
    let loaded = $state(false);
    let input = $state("");
    let busy = $state(false);
    let error = $state("");

    onMount(async () => {
        try {
            origins = (await api<{ origins: string[] }>(`/db/${dbId}/origins`)).origins;
        } catch (e) {
            error = errMsg(e);
        } finally {
            loaded = true;
        }
    });

    async function save(next: string[]) {
        busy = true;
        error = "";
        try {
            origins = (
                await api<{ origins: string[] }>(`/db/${dbId}/origins`, {
                    method: "PATCH",
                    json: { origins: next },
                })
            ).origins;
            return true;
        } catch (e) {
            error = errMsg(e);
            return false;
        } finally {
            busy = false;
        }
    }

    async function add() {
        const value = input.trim();
        if (!value) return;
        if (await save([...origins, value])) input = "";
    }
</script>

<section class="panel">
    <h2>Allowed websites</h2>
    <p class="note">
        Choose which websites can send queries to this database from a browser. Each one needs your API key, and
        Kiln's own dashboard always works. With an empty list, only Kiln and the sites its operator allows can.
    </p>

    {#if error}<div class="alert">{error}</div>{/if}

    {#if loaded}
        {#each origins as o (o)}
            <div class="kv" style="grid-template-columns: 1fr auto">
                <code>{o}</code>
                <button class="btn ghost sm" disabled={busy} onclick={() => save(origins.filter((x) => x !== o))} aria-label="Remove {o}">
                    <X size={14} />
                </button>
            </div>
        {:else}
            <p class="note">No websites yet.</p>
        {/each}

        <div class="row" style="margin-top: 1rem">
            <label class="field">
                <span>Website</span>
                <input
                    bind:value={input}
                    placeholder="https://itsbr0dyy.dev"
                    spellcheck="false"
                    onkeydown={(e) => e.key === "Enter" && add()}
                />
            </label>
            <button class="btn" disabled={busy || !input.trim()} onclick={add}>
                <Plus size={16} /> Add
            </button>
        </div>

        <p class="note" style="margin-top: 0.75rem">
            Use the exact address, like <code>https://itsbr0dyy.dev</code>, <code>https://repo.itsbr0dyy.dev</code> or
            <code>http://localhost:3000</code>. No path or trailing slash, and <code>http://</code> only works for
            localhost.
        </p>
    {/if}
</section>