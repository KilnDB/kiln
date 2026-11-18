<script lang="ts">
    import { ArrowRight } from "lucide-svelte";
    import type { DbType } from "#lib/api.ts";
    import TypePicker from "./TypePicker.svelte";

    let {
        name = $bindable(""),
        type = $bindable<DbType>("postgres"),
        oncontinue,
    }: { name?: string; type?: DbType; oncontinue: () => void } = $props();

    let valid = $derived(name.trim().length > 0 && name.trim().length <= 40);

    function submit(e: SubmitEvent) {
        e.preventDefault();
        if (valid) oncontinue();
    }
</script>

<form class="panel" onsubmit={submit}>
    <label class="field">
        <span>Database name</span>
        <input bind:value={name} placeholder="my-app-db" maxlength="40" autocomplete="off" spellcheck="false" required />
    </label>
    <p class="note">Shown in your dashboard. A short address is made from it.</p>

    <h2>Choose a type</h2>
    <TypePicker bind:value={type} />

    <div class="actions">
        <button class="btn" disabled={!valid}>Create database <ArrowRight size={16} /></button>
    </div>
</form>

<style>
    h2 {
        margin: 1.75rem 0 0.9rem;
    }

    .actions {
        display: flex;
        justify-content: flex-end;
        margin-top: 1.5rem;
    }
</style>
