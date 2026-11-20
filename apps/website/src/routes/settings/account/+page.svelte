<script lang="ts">
    import { onMount } from "svelte";
    import { api, errMsg, type AccountInfo } from "#lib/api.ts";
    import AccountConnections from "#lib/components/settings/AccountConnections.svelte";
    import AccountProfile from "#lib/components/settings/AccountProfile.svelte";
    import SignOutEverywhere from "#lib/components/settings/SignOutEverywhere.svelte";

    let account = $state<AccountInfo | null>(null);
    let error = $state("");

    onMount(async () => {
        try {
            account = (await api<{ account: AccountInfo }>("/account")).account;
        } catch (e) {
            error = errMsg(e);
        }
    });
</script>

{#if error}<div class="alert">{error}</div>{/if}

{#if account}
    <AccountProfile {account} />
    <AccountConnections {account} />
    <SignOutEverywhere sessions={account.sessions} />
{:else if !error}
    <p class="empty">Loading…</p>
{/if}
