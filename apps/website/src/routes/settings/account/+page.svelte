<script lang="ts">
    import { onMount } from "svelte";
    import { page } from "$app/state";
    import { api, errMsg, type AccountInfo } from "#lib/api.ts";
    import AccountConnections from "#lib/components/settings/AccountConnections.svelte";
    import AccountProfile from "#lib/components/settings/AccountProfile.svelte";
    import SignOutEverywhere from "#lib/components/settings/SignOutEverywhere.svelte";

    let account = $state<AccountInfo | null>(null);
    let error = $state("");

    const NOTES: Record<string, string> = {
        taken: "That account already has its own Kiln account. Ask an admin to merge the two.",
        have: "You already have one of those connected.",
        access_denied: "You didn't allow access, so nothing was connected.",
        invalid_state: "That link expired, please try again.",
        github_failed: "Something went wrong connecting GitHub, please try again.",
        codeberg_failed: "Something went wrong connecting Codeberg, please try again.",
        disabled: "That login isn't available right now.",
    };

    let linked = $derived(page.url.searchParams.get("linked"));
    let problem = $derived(NOTES[page.url.searchParams.get("link_error") ?? ""] ?? "");

    async function load() {
        try {
            account = (await api<{ account: AccountInfo }>("/account")).account;
        } catch (e) {
            error = errMsg(e);
        }
    }

    onMount(load);
</script>

{#if linked}
    <div class="alert ok">{linked === "codeberg" ? "Codeberg" : "GitHub"} is connected.</div>
{/if}
{#if problem}<div class="alert">{problem}</div>{/if}
{#if error}<div class="alert">{error}</div>{/if}

{#if account}
    <AccountProfile {account} />
    <AccountConnections {account} onchange={load} />
    <SignOutEverywhere sessions={account.sessions} />
{:else if !error}
    <p class="empty">Loading…</p>
{/if}

<style>
    .ok {
        border-color: rgba(143, 214, 148, 0.45);
        color: #2f9e4a;
    }
</style>
