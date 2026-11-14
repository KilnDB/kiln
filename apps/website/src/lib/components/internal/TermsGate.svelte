<script lang="ts">
    import { goto } from "$app/navigation";
    import { LogOut, ScrollText } from "lucide-svelte";
    import { acceptTerms, logout } from "#lib/auth.svelte.js";

    let busy = $state(false);
    let error = $state("");

    async function accept() {
        busy = true;
        error = "";
        const problem = await acceptTerms();
        if (problem) error = problem;
        busy = false;
    }

    async function signOut() {
        await logout();
        await goto("/");
    }
</script>

<div class="wrap">
    <div class="box">
        <div class="icon"><ScrollText size={32} /></div>
        <h1>One last thing</h1>
        <p>Before you start using Kiln, please read and accept our terms.</p>

        <ul>
            <li><a href="/legal/terms" target="_blank" rel="noopener">Terms of Service</a></li>
            <li><a href="/legal/privacy" target="_blank" rel="noopener">Privacy Policy</a></li>
            <li><a href="/legal/acceptable-use" target="_blank" rel="noopener">Acceptable Use Policy</a></li>
        </ul>

        <p class="note">By clicking the button you agree to all three. You can't use Kiln until you accept.</p>

        {#if error}<div class="alert">{error}</div>{/if}

        <div class="actions">
            <button class="btn" disabled={busy} onclick={accept}>
                {busy ? "Saving…" : "I accept the Terms and Conditions"}
            </button>
            <button class="btn ghost" onclick={signOut}><LogOut size={16} /> Log out</button>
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
        width: min(520px, 100%);
        padding: 2.5rem 2rem;
        border: 2px solid var(--accent-2);
        border-radius: 28px;
        background: var(--card);
        text-align: center;
    }

    .icon {
        display: inline-grid;
        place-items: center;
        width: 72px;
        height: 72px;
        margin-bottom: 1rem;
        border: 2px solid var(--accent-2);
        border-radius: 50%;
        color: var(--accent);
    }

    h1 {
        margin: 0 0 1rem;
        font-family: var(--font-display);
        font-weight: 400;
        font-size: clamp(2.6rem, 8vw, 3.6rem);
        line-height: 1;
    }

    p {
        margin: 0 0 0.75rem;
        color: var(--muted);
    }

    ul {
        margin: 0 0 1rem;
        padding: 0.75rem 1rem;
        list-style: none;
        border: 2px solid var(--line);
        border-radius: 14px;
    }

    li {
        padding: 0.25rem 0;
    }

    a {
        color: var(--accent);
    }

    .alert {
        text-align: left;
    }

    .actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 0.75rem;
        margin-top: 1.5rem;
    }
</style>
