<script lang="ts">
    import { auth, API, logout } from "#lib/auth.svelte.js";
    import GithubIcon from "#lib/components/logos/GithubIcon.svelte";
    import { openLogin } from "#lib/login.svelte.ts";
</script>

{#if auth.loading}
    <span class="placeholder"></span>
{:else if auth.user}
    <button class="user" type="button" onclick={logout} aria-label="Log out">
        <span class="info">
            {#if auth.user.avatar_url}
                <img src={auth.user.avatar_url} alt="" width="32" height="32" />
            {/if}
            <span>{auth.user.login}</span>
        </span>
        <span class="out">Log out</span>
    </button>
{:else}
    <button type="button" class="login" onclick={openLogin}>
        <GithubIcon size={1.25} fill="#201617" />
        Log in
    </button>
{/if}

<style>
    .login {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.55rem 1.1rem;
        border: 0;
        border-radius: 999px;
        background: #fff;
        color: #201617;
        font: inherit;
        font-weight: 600;
        font-size: 0.95rem;
        cursor: pointer;
        text-decoration: none;
        transition: transform 0.15s ease, background 0.15s ease;
    }

    .login:hover {
        background: var(--accent);
    }

    .user {
        display: inline-grid;
        align-items: center;
        justify-items: center;
        padding: 0;
        border: 2px solid var(--line);
        border-radius: 999px;
        background: transparent;
        color: var(--fg);
        font: inherit;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.15s ease, border-color 0.15s ease;
    }

    .info,
    .out {
        grid-area: 1 / 1;
    }

    .info {
        display: inline-flex;
        align-items: center;
        gap: 0.6rem;
        padding: 0.3rem 0.9rem 0.3rem 0.3rem;
    }

    .user:not(:has(img)) .info {
        padding-left: 0.9rem;
    }

    .info img {
        border-radius: 50%;
        display: block;
    }

    .out {
        opacity: 0;
    }

    .user:hover,
    .user:focus-visible {
        background: #e5484d;
        border-color: #e5484d;
        outline: none;
    }

    .user:hover .info,
    .user:focus-visible .info {
        opacity: 0;
    }

    .user:hover .out,
    .user:focus-visible .out {
        opacity: 1;
    }

    .placeholder {
        display: inline-block;
        width: 11rem;
        height: 2.4rem;
        border-radius: 999px;
        background: var(--card);
    }
</style>