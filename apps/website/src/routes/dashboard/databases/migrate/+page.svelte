<script lang="ts">
    import { page } from "$app/state";
    import { goto } from "$app/navigation";
    import { ApiError, api, errMsg, type MigrationJob, type MigrationSource } from "#lib/api.ts";
    import MigrationProgress from "#lib/components/dashboard/migrate/MigrationProgress.svelte";
    import RailwayUrlStep from "#lib/components/dashboard/migrate/RailwayUrlStep.svelte";
    import SourceFound from "#lib/components/dashboard/migrate/SourceFound.svelte";
    import WizardShell from "#lib/components/dashboard/create/WizardShell.svelte";

    let url = $state("");
    let found = $state<MigrationSource | null>(null);
    let checking = $state(false);
    let failed = $state<"online" | "type" | null>(null);
    let error = $state("");
    let starting = $state(false);
    let startError = $state("");

    let jobId = $derived(page.url.searchParams.get("job") ?? "");
    let job = $state<MigrationJob | null>(null);
    let loadError = $state("");

    let step = $derived(jobId ? 2 : found ? 1 : 0);

    async function check() {
        checking = true;
        failed = null;
        error = "";
        try {
            found = (await api<{ source: MigrationSource }>("/migrations/inspect", { method: "POST", json: { url } })).source;
        } catch (e) {
            failed = e instanceof ApiError && e.detail === "type" ? "type" : "online";
            error = errMsg(e);
        } finally {
            checking = false;
        }
    }

    async function start() {
        starting = true;
        startError = "";
        try {
            const r = await api<{ migration: MigrationJob }>("/migrations", { method: "POST", json: { url } });
            url = "";
            found = null;
            job = r.migration;
            await goto(`/dashboard/databases/migrate?job=${r.migration.id}`);
        } catch (e) {
            startError = errMsg(e);
        } finally {
            starting = false;
        }
    }

    async function cancel() {
        try {
            await api(`/migrations/${jobId}`, { method: "DELETE" });
        } catch (e) {
            loadError = errMsg(e);
        }
    }

    async function startOver() {
        found = null;
        job = null;
        await goto("/dashboard/databases/migrate", { replaceState: true });
    }

    $effect(() => {
        const id = jobId;
        if (!id) {
            job = null;
            return;
        }

        let stop = false;
        let timer: ReturnType<typeof setTimeout>;

        const tick = async () => {
            try {
                const r = await api<{ migration: MigrationJob }>(`/migrations/${id}`);
                if (stop) return;
                job = r.migration;
                loadError = "";

                if (r.migration.status === "done" && r.migration.database_id) {
                    timer = setTimeout(() => {
                        if (!stop) void goto(`/dashboard/databases/${r.migration.database_id}`, { replaceState: true });
                    }, 1800);
                    return;
                }
                if (r.migration.status === "failed") return;
            } catch (e) {
                loadError = errMsg(e);
            }
            if (!stop) timer = setTimeout(tick, 1000);
        };

        timer = setTimeout(tick, 0);
        return () => {
            stop = true;
            clearTimeout(timer);
        };
    });
</script>

<svelte:head>
    <title>migrate from railway · kiln</title>
</svelte:head>

<WizardShell
    title="Migrate from Railway"
    subtitle="Bring a database over with just its URL."
    backHref="/dashboard/databases"
    backLabel="Databases"
    steps={["Connect", "Review", "Copy"]}
    current={step}
>
    {#if step === 0}
        <RailwayUrlStep bind:url {checking} {failed} {error} oncheck={check} />
    {:else if step === 1 && found}
        <SourceFound source={found} {starting} error={startError} onback={() => (found = null)} onstart={start} />
    {:else if job}
        <MigrationProgress {job} oncancel={cancel} onretry={startOver} />
        {#if loadError}<div class="alert" style="margin-top: 1rem">{loadError}</div>{/if}
    {:else}
        <p class="note">Loading…</p>
    {/if}
</WizardShell>
