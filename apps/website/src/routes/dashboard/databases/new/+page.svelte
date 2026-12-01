<script lang="ts">
    import { untrack } from "svelte";
    import { page } from "$app/state";
    import { goto } from "$app/navigation";
    import { api, errMsg, type Db, type DbType } from "#lib/api.ts";
    import { newRunId, recallRun, rememberRun, sleep, withParams } from "#lib/wizard.ts";
    import CreatingScreen from "#lib/components/dashboard/create/CreatingScreen.svelte";
    import DatabaseSetupStep from "#lib/components/dashboard/create/DatabaseSetupStep.svelte";
    import WizardShell from "#lib/components/dashboard/create/WizardShell.svelte";

    const TYPES: string[] = ["postgres", "mysql", "mongo", "redis", "clickhouse", "sqlite"];

    let q = $derived(page.url.searchParams);
    let step = $derived(q.get("step") === "creating" ? 1 : 0);
    let paramName = $derived(q.get("name") ?? "");
    let paramType = $derived<DbType>(TYPES.includes(q.get("type") ?? "") ? (q.get("type") as DbType) : "postgres");
    let run = $derived(q.get("run") ?? "");

    let name = $state("");
    let type = $state<DbType>("postgres");

    $effect(() => {
        name = paramName;
        type = paramType;
    });

    let done = $state(false);
    let error = $state("");
    let attempt = $state(0);
    let running = false;

    $effect(() => {
        if (step !== 1) return;
        attempt;
        untrack(() => void create());
    });

    async function create() {
        if (running) return;
        running = true;
        error = "";
        done = false;

        try {
            if (!paramName.trim() || !run) {
                await goto(withParams(page.url, { step: "setup", run: null }), { replaceState: true, reset: false });
                return;
            }

            const existing = recallRun("db", run);
            if (existing) {
                await goto(`/dashboard/databases/${existing}`, { replaceState: true });
                return;
            }

            const began = Date.now();
            const { database } = await api<{ database: Db }>("/db/create", {
                method: "POST",
                json: { name: paramName.trim(), type: paramType },
            });
            rememberRun("db", run, database.id);

            done = true;
            await sleep(Math.max(900, 2600 - (Date.now() - began)));
            await goto(`/dashboard/databases/${database.id}`, { replaceState: true });
        } catch (e) {
            error = errMsg(e);
        } finally {
            running = false;
        }
    }

    async function next() {
        const opts = { reset: false };
        await goto(withParams(page.url, { step: "setup", name: name.trim(), type }), { ...opts, replaceState: true });
        await goto(withParams(page.url, { step: "creating", name: name.trim(), type, run: newRunId() }), opts);
    }

    const back = () => goto(withParams(page.url, { step: "setup", run: null }), { replaceState: true, reset: false });

    let note = $derived(
        paramType === "mysql" || paramType === "clickhouse" ? "This type takes a little longer to get ready." : "",
    );
</script>

<svelte:head>
    <title>create database · kiln</title>
</svelte:head>

<WizardShell
    title="Create a database"
    subtitle="Pick a name and a type. It runs in its own container."
    backHref="/dashboard/databases"
    backLabel="Databases"
    steps={["Set it up", "Create"]}
    current={step}
>
    {#if step === 0}
        <DatabaseSetupStep bind:name bind:type oncontinue={next} />
    {:else}
        {#key attempt}
            <CreatingScreen
                title="Creating your database"
                steps={["Preparing the container", "Starting the database", "Setting up your login", "Almost ready"]}
                {done}
                {error}
                {note}
                onretry={() => attempt++}
                onback={back}
            />
        {/key}
    {/if}
</WizardShell>
