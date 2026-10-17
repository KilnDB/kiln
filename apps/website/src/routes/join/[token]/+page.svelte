<script lang="ts">
    import { onMount } from "svelte";
    import { page } from "$app/state";
    import { goto } from "$app/navigation";
    import { Database as DatabaseIcon } from "lucide-svelte";
    import { API, auth, loadUser } from "../../../lib/auth.svelte";
    import { setReturn } from "../../../lib/return";
    import { api, errMsg, fmtDate } from "../../../lib/api";
    import "#lib/dashboard.css";

    type Preview = { database: string; type: string; invited_by: string; expires_at: string };

    const token = page.params.token ?? "";

    let preview = $state<Preview | null>(null);
    let error = $state("");
    let loaded = $state(false);
    let accepting = $state(false);

    onMount(async () => {
        await loadUser();
        try {
            preview = (await api<{ invite: Preview }>(`/invites/${token}`)).invite;
        } catch (e) {
            error = errMsg(e);
        } finally {
            loaded = true;
        }
    });

    function login() {
        setReturn(`/join/${token}`);
        location.href = `${API}/auth/github`;
    }

    async function accept() {
        accepting = true;
        error = "";
        try {
            const r = await api<{ id: string }>(`/invites/${token}/accept`, { method: "POST" });
            await goto(`/dashboard/databases/${r.id}`);
        } catch (e) {
            error = errMsg(e);
            accepting = false;
        }
    }
</script>

<svelte:head>
    <title>join · kiln</title>
</svelte:head>

<div class="dash">
    <div class="wrap">
        <div class="box">
            <div class="icon"><DatabaseIcon size={30} /></div>

            {#if !loaded || auth.loading}
                <p class="note">Loading…</p>
            {:else if !preview}
                <h1>Invite not found</h1>
                <p>{error || "This invite link is invalid or has expired."}</p>
                <a class="btn ghost" href="/">Back to kiln</a>
            {:else}
                <h1>You're invited</h1>
                <p>
                    <strong>@{preview.invited_by}</strong> shared the {preview.type} database
                    <strong>{preview.database}</strong> with you.
                </p>
                <p class="note">
                    You'll be able to use it but not delete it. This link expires {fmtDate(preview.expires_at)}.
                </p>

                {#if error}<div class="alert">{error}</div>{/if}

                {#if auth.user}
                    <button class="btn" disabled={accepting} onclick={accept}>
                        {accepting ? "Joining…" : "Accept invite"}
                    </button>
                {:else}
                    <button class="btn" onclick={login}>Log in with GitHub to accept</button>
                {/if}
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
        width: min(480px, 100%);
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

    .btn {
        margin-top: 0.75rem;
    }
</style>