<script lang="ts">
    import { goto } from "$app/navigation";
    import { Ban, LogOut } from "lucide-svelte";
    import { logout } from "../auth.svelte";

    async function signOut() {
        await logout();
        await goto("/");
    }
</script>

<div class="wrap">
    <div class="box">
        <div class="icon"><Ban size={34} /></div>
        <h1>You're banned</h1>
        <p>You are currently banned. You cannot access these features.</p>
        <p>Join the Discord and notify a mod to appeal.</p>
        <div class="actions">
            <a class="btn" href="/discord" target="_blank" rel="noopener">Join Discord</a>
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
        border: 2px solid rgba(255, 138, 128, 0.45);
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
        border: 2px solid rgba(255, 138, 128, 0.45);
        border-radius: 50%;
        color: #ff8a80;
    }

    h1 {
        margin: 0 0 1rem;
        font-family: var(--font-display);
        font-weight: 400;
        font-size: clamp(2.6rem, 8vw, 3.6rem);
        line-height: 1;
        color: #ff8a80;
    }

    p {
        margin: 0 0 0.6rem;
        color: var(--muted);
    }

    .actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 0.75rem;
        margin-top: 1.75rem;
    }
</style>