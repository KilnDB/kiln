<script lang="ts">
    import { onMount } from "svelte";
    import { page } from "$app/state";
    import { FlaskConical } from "lucide-svelte";
    import { API } from "../../../lib/auth.svelte";
    import { api, fmtDate } from "../../../lib/api";
    import "#lib/dashboard.css";

    const token = page.params.token ?? "";

    let invite = $state<{ email: string; expires_at: string } | null>(null);
    let loaded = $state(false);

    let providers = $state<string[]>(["github"]);

    onMount(async () => {
        try {
            providers = (await api<{ providers: string[] }>("/auth/providers")).providers;
        } catch {}
    });

    const RESULTS: Record<string, string> = {
        mismatch:
            "That GitHub account doesn't have the invited email as a verified email address, so nothing was changed. Log in with the GitHub account that has it, or ask for a new invite.",
        banned: "This account can't join the beta.",
        invalid: "This invite has already been used or has expired.",
    };
    let result = $derived(RESULTS[page.url.searchParams.get("result") ?? ""] ?? "");

    onMount(async () => {
        try {
            invite = (await api<{ invite: { email: string; expires_at: string } }>(`/beta/${token}`)).invite;
        } catch {
            invite = null;
        } finally {
            loaded = true;
        }
    });
</script>

<svelte:head>
    <title>beta invite · kiln</title>
</svelte:head>

<div class="dash">
    <div class="wrap">
        <div class="box">
            <div class="icon"><FlaskConical size={30} /></div>

            {#if !loaded}
                <p class="note">Loading…</p>
            {:else if !invite}
                <h1>Invite not found</h1>
                <p>{result || "This invite has already been used or has expired. Ask for a new one."}</p>
                <a class="btn ghost" href="/">Back to kiln</a>
            {:else}
                <h1>You're invited</h1>
                <p>You've been invited to try the Kiln beta.</p>
                <p class="note">
                    This invite is for <strong>{invite.email}</strong>. Log in with a GitHub account that has that email
                    verified. It works once, until {fmtDate(invite.expires_at)}.
                </p>

                {#if result}<div class="alert">{result}</div>{/if}

                <a class="btn" href={`${API}/beta/${token}/start`}>Log in with GitHub to join</a>
            {/if}
        </div>
    </div>
</div>

<style>
    .wrap {
        display: grid;
        place-items: center;
        min-height: 100vh;
        padding: 1.5rem;
    }

    .box {
        width: min(500px, 100%);
        padding: 2.5rem 2rem;
        border: 2px solid var(--line);
        border-radius: 28px;
        background: var(--card);
        text-align: center;
    }

    .icon {
        display: inline-grid;
        place-items: center;
        width: 68px;
        height: 68px;
        margin-bottom: 1rem;
        border: 2px solid var(--accent-2);
        border-radius: 50%;
        color: var(--accent);
    }

    h1 {
        margin: 0 0 0.75rem;
        font-family: var(--font-display);
        font-weight: 400;
        font-size: clamp(2.4rem, 8vw, 3.2rem);
        line-height: 1;
    }

    p {
        margin: 0 0 0.75rem;
        color: var(--muted);
    }

    strong {
        color: var(--fg);
    }

    .alert {
        text-align: left;
    }

    .btn {
        margin-top: 0.75rem;
    }
</style>
