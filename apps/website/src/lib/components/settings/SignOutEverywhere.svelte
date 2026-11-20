<script lang="ts">
    import { goto } from "$app/navigation";
    import { LogOut } from "lucide-svelte";
    import { api, errMsg } from "#lib/api.ts";
    import { clearUser } from "#lib/auth.svelte.ts";
    import { confirmDialog } from "#lib/confirm.svelte.ts";

    let { sessions }: { sessions: number } = $props();

    let busy = $state(false);
    let error = $state("");

    async function signOutEverywhere() {
        const ok = await confirmDialog({
            title: "Sign out everywhere?",
            message:
                "You'll be logged out on every device, including this one, and you'll need to log in with GitHub again. Your API key isn't affected.",
            confirmLabel: "Sign out everywhere",
            danger: true,
        });
        if (!ok) return;

        busy = true;
        error = "";
        try {
            await api("/account/sign-out-everywhere", { method: "POST" });
            clearUser();
            await goto("/");
        } catch (e) {
            error = errMsg(e);
            busy = false;
        }
    }
</script>

<section>
    <h2>Security</h2>
    <p class="sub">Manage and protect your account.</p>

    {#if error}<div class="alert">{error}</div>{/if}

    <div class="card">
        <div class="text">
            <strong>Sign out everywhere</strong>
            <small>
                Log out of all devices with a single click.
                {sessions > 0 ? `You're signed in on ${sessions} ${sessions === 1 ? "device" : "devices"}.` : ""}
            </small>
        </div>
        <button class="btn danger" disabled={busy} onclick={signOutEverywhere}>
            <LogOut size={16} /> {busy ? "Signing out…" : "Sign out everywhere"}
        </button>
    </div>
</section>

<style>
    h2 {
        margin: 0;
        font-size: 1.5rem;
    }

    .sub {
        margin: 0.2rem 0 1rem;
        color: var(--muted);
    }

    .card {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: 1.1rem 1.5rem;
        border: 1px solid var(--line);
        border-radius: 18px;
        background: var(--card);
    }

    .text {
        display: grid;
        gap: 0.2rem;
        max-width: 460px;
    }

    small {
        color: var(--muted);
    }
</style>
