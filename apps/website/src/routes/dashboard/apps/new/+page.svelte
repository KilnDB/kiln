<script lang="ts">
    import { tick, untrack } from "svelte";
    import { fly } from "svelte/transition";
    import { cubicOut } from "svelte/easing";
    import { page } from "$app/state";
    import { goto } from "$app/navigation";
    import { api, errMsg, type App } from "#lib/api.ts";
    import {
        newRunId,
        recallRun,
        rememberRun,
        repoFromParams,
        repoToParams,
        sleep,
        smooth,
        withParams,
        type RepoChoice,
    } from "#lib/wizard.ts";
    import AppDetailsStep from "#lib/components/dashboard/create/AppDetailsStep.svelte";
    import AppRepoStep from "#lib/components/dashboard/create/AppRepoStep.svelte";
    import CreatingScreen from "#lib/components/dashboard/create/CreatingScreen.svelte";
    import WizardShell from "#lib/components/dashboard/create/WizardShell.svelte";

    const NOTES: Record<string, string> = {
        connected: "GitHub connected. Pick a repository.",
        requested: "Request sent. Once an organization owner approves it, press Connect GitHub again.",
        denied: "You didn't allow access, so nothing was connected.",
        mismatch: "That GitHub account isn't the one you're logged in with, so nothing was connected.",
        invalid: "That link expired, please try connecting again.",
        error: "Something went wrong connecting GitHub, please try again.",
        login: "Log in first, then connect GitHub.",
        disabled: "GitHub isn't set up on this server.",
    };

    const CODEBERG_NOTES: Record<string, string> = {
        connected: "Codeberg connected. Pick a repository.",
        taken: "That Codeberg account is already connected to a different Kiln account. Ask an admin to merge them.",
        have: "A different Codeberg account is already connected to yours.",
        access_denied: "You didn't allow access, so nothing was connected.",
        invalid_state: "That link expired, please try connecting again.",
        codeberg_failed: "Something went wrong connecting Codeberg, please try again.",
        disabled: "Codeberg isn't set up on this server.",
    };

    let q = $derived(page.url.searchParams);
    let step = $derived<"repo" | "details" | "creating">(
        q.get("step") === "creating" ? "creating" : q.get("step") === "details" ? "details" : "repo",
    );
    let repo = $derived<RepoChoice | null>(repoFromParams(q));
    let run = $derived(q.get("run") ?? "");
    let note = $derived(NOTES[q.get("github") ?? ""] ?? CODEBERG_NOTES[q.get("codeberg") ?? ""] ?? "");

    let name = $state("");
    let branch = $state("");

    $effect(() => {
        name = q.get("name") ?? repo?.label.split("/")[1] ?? "";
        branch = q.get("branch") ?? "";
    });

    function go(changes: Record<string, string | null>, replace = false) {
        return goto(withParams(page.url, changes), { replaceState: replace, reset: false });
    }

    function pickRepo(choice: RepoChoice) {
        void go({ ...repoToParams(choice), step: "details", name: null, branch: null, github: null, codeberg: null });
    }

    async function submit() {
        await go({ step: "details", name: name.trim(), branch: branch.trim() || null }, true);
        await go({ step: "creating", run: newRunId() });
    }

    let detailsEl = $state<HTMLElement>();

    $effect(() => {
        const current = step;
        const chosen = repo?.label;
        if (current === "details" && chosen) {
            void tick().then(() => detailsEl?.scrollIntoView({ behavior: smooth(), block: "start" }));
        } else if (current === "repo") {
            window.scrollTo({ top: 0, behavior: smooth() });
        }
    });

    $effect(() => {
        if (step !== "repo" && !repo) untrack(() => void go({ step: "repo", run: null }, true));
    });

    let done = $state(false);
    let error = $state("");
    let attempt = $state(0);
    let running = false;

    $effect(() => {
        if (step !== "creating") return;
        attempt;
        untrack(() => void make());
    });

    async function make() {
        if (running) return;
        running = true;
        error = "";
        done = false;

        try {
            const cleanName = (q.get("name") ?? "").trim();
            if (!repo || !cleanName || !run) return;

            const existing = recallRun("app", run);
            if (existing) {
                await goto(`/dashboard/apps/${existing}`, { replaceState: true });
                return;
            }

            const began = Date.now();
            const ref = (q.get("branch") ?? "").trim() || undefined;
            const json =
                repo.kind === "github"
                    ? { name: cleanName, github: { installationId: repo.installation, repoId: repo.repoId, ref } }
                    : repo.kind === "codeberg"
                      ? { name: cleanName, codeberg: { repoId: repo.repoId, ref } }
                      : { name: cleanName, repo: repo.url, ref };

            const { app } = await api<{ app: App }>("/apps", { method: "POST", json });
            rememberRun("app", run, app.id);

            done = true;
            await sleep(Math.max(900, 2800 - (Date.now() - began)));
            await goto(`/dashboard/apps/${app.id}`, { replaceState: true });
        } catch (e) {
            error = errMsg(e);
        } finally {
            running = false;
        }
    }

    const back = () => go({ step: "details", run: null }, true);

    let current = $derived(step === "repo" ? 0 : step === "details" ? 1 : 2);
</script>

<svelte:head>
    <title>create app · kiln</title>
</svelte:head>

<WizardShell
    title="Create an app"
    subtitle="Deploy a container straight from a GitHub repo."
    backHref="/dashboard/apps"
    backLabel="Apps"
    steps={["Repository", "Set it up", "Deploy"]}
    {current}
>
    {#if step !== "creating"}
        <section class="stage" class:dim={step === "details"}>
            <AppRepoStep {note} selected={repo} oncontinue={pickRepo} />
        </section>

        {#if step === "details" && repo}
            <section class="stage later" bind:this={detailsEl} in:fly={{ y: 90, duration: 700, easing: cubicOut }}>
                <AppDetailsStep
                    {repo}
                    bind:name
                    bind:branch
                    onchange={() => go({ step: "repo" })}
                    oncreate={submit}
                />
            </section>
        {/if}
    {:else}
        {#key attempt}
            <CreatingScreen
                title="Creating your app"
                steps={[
                    "Checking your repository",
                    "Registering the app",
                    "Handing it to the builder",
                    "Starting the first build",
                ]}
                {done}
                {error}
                note="The build log is on the app's page."
                onretry={() => attempt++}
                onback={back}
            />
        {/key}
    {/if}
</WizardShell>

<style>
    .stage {
        min-height: calc(100vh - 16rem);
        scroll-margin-top: 1.5rem;
    }

    .later {
        min-height: 100vh;
        padding-top: 1rem;
    }

    .dim {
        opacity: 0.45;
        transition: opacity 0.5s;
    }

    .dim:hover,
    .dim:focus-within {
        opacity: 0.85;
    }
</style>
