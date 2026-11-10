<script lang="ts">
    import Select from "#lib/components/Select.svelte";

    type Mode = "inherit" | "unlimited" | "set";
    type Val = number | null | "inherit";

    let {
        label,
        kind,
        value = $bindable<Val>("inherit"),
        allowInherit = false,
    }: { label: string; kind: "count" | "bytes"; value?: Val; allowInherit?: boolean } = $props();

    const MB = 1024 ** 2;
    const GB = 1024 ** 3;
    const round = (n: number) => Math.round(n * 100) / 100;

    /* svelte-ignore state_referenced_locally */
    const start = value;
    const inGb = kind === "bytes" && typeof start === "number" && start >= GB;
    const startMode: Mode = start === "inherit" ? "inherit" : start === null ? "unlimited" : "set";

    let mode = $state<Mode>(!allowInherit && startMode === "inherit" ? "set" : startMode);
    let unit = $state<"MB" | "GB">(inGb || typeof start !== "number" ? "GB" : "MB");
    let amount = $state<number>(
        typeof start === "number" ? (kind === "bytes" ? round(start / (inGb ? GB : MB)) : start) : 0,
    );

    let modes = $derived([
        ...(allowInherit ? [{ value: "inherit" as Mode, label: "Plan default" }] : []),
        { value: "unlimited" as Mode, label: "Unlimited" },
        { value: "set" as Mode, label: "Limit to" },
    ]);

    $effect(() => {
        if (mode === "inherit") value = "inherit";
        else if (mode === "unlimited") value = null;
        else {
            const n = Number(amount) || 0;
            value = kind === "bytes" ? Math.round(n * (unit === "GB" ? GB : MB)) : Math.max(0, Math.floor(n));
        }
    });
</script>

<div class="limit">
    <span class="label">{label}</span>
    <Select options={modes} bind:value={mode} {label} />
    {#if mode === "set"}
        <input type="number" min="0" step={kind === "bytes" ? "any" : "1"} bind:value={amount} />
        {#if kind === "bytes"}
            <select bind:value={unit} style="width: auto">
                <option value="MB">MB</option>
                <option value="GB">GB</option>
            </select>
        {/if}
    {/if}
</div>

<style>
    .limit {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.75rem;
        padding: 0.6rem 0;
        border-top: 1px solid var(--line);
    }

    .limit:first-of-type {
        border-top: 0;
    }

    .label {
        width: 120px;
        color: var(--muted);
    }

    input[type="number"] {
        width: 130px;
    }
</style>
