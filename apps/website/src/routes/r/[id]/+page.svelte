<script lang="ts">
    import { onMount } from "svelte";
    import { page } from "$app/state";
    import { ArrowRight } from "lucide-svelte";
    import { api } from "#lib/api.ts";
    import { API, auth } from "#lib/auth.svelte.ts";
    import { openLogin } from "#lib/login.svelte.ts";
    import InvitedArt from "#lib/components/referral/InvitedArt.svelte";

    type Referrer = { username: string; avatar_url: string | null } | null;

    let id = $derived(page.params.id ?? "");
    let referrer = $state<Referrer>(null);
    let loggedIn = $state(false);
    let ready = $state(false);
    let failed = $state(false);

    onMount(async () => {
        try {
            const r = await api<{ referrer: Referrer; loggedIn: boolean }>(`/r/${id}/visit`, { method: "POST" });
            referrer = r.referrer;
            loggedIn = r.loggedIn;
        } catch {
            failed = true;
        }
        ready = true;
    });

    let already = $derived(loggedIn || !!auth.user);

    function start() {
        if (failed) location.href = `${API}/r/${id}`;
        else openLogin();
    }
</script>

<svelte:head>
    <title>You're invited to Kiln</title>
    <meta name="robots" content="noindex" />
    <meta property="og:title" content="You're invited to Kiln" />
    <meta property="og:description" content="Databases, apps and a CDN under one account." />
</svelte:head>

<main class="wrap">
    <section class="copy">
        <span class="label">{already ? "Welcome back" : "Welcome!"}</span>

        {#if !ready}
            <h1>&nbsp;</h1>
        {:else if already}
            <h1>You're already part of Kiln</h1>
            <p>You've got an account, so there's nothing to sign up for. Head back to your dashboard.</p>
            <a class="cta" href="/dashboard">Open your dashboard <ArrowRight size={18} /></a>
        {:else}
            {#if referrer}
                <h1>
                    You were invited by
                    <span class="who">
                        {#if referrer.avatar_url}<img src={referrer.avatar_url} alt="" />{/if}
                        @{referrer.username}
                    </span>
                </h1>
            {:else}
                <h1>You've been invited to Kiln</h1>
            {/if}

            <p>
                You're almost there! Make a free Kiln account to host databases, run apps and serve files from one
                place. It only takes a minute.
            </p>

            <button class="cta" type="button" onclick={start}>Complete sign up <ArrowRight size={18} /></button>
        {/if}
    </section>

    <div class="art"><InvitedArt /></div>
</main>

<style>
    .wrap {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: clamp(1.5rem, 4vw, 4rem);
        align-items: center;
        max-width: 1180px;
        min-height: calc(100vh - var(--nav-h, 58px));
        margin: 0 auto;
        padding: 2rem clamp(1rem, 4vw, 2.5rem) 4rem;
    }

    .copy {
        display: grid;
        gap: 1.1rem;
        justify-items: start;
    }

    .label {
        color: var(--accent);
        font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
        font-size: 0.8rem;
        letter-spacing: 0.18em;
        text-transform: uppercase;
    }

    h1 {
        margin: 0;
        font-family: var(--font-display);
        font-size: clamp(2.6rem, 6vw, 4.4rem);
        font-weight: 400;
        line-height: 1.02;
    }

    .who {
        display: inline-flex;
        align-items: center;
        gap: 0.35em;
        color: var(--accent);
    }

    .who img {
        width: 0.8em;
        height: 0.8em;
        border-radius: 50%;
        object-fit: cover;
    }

    p {
        max-width: 46ch;
        margin: 0;
        color: var(--muted);
        font-size: 1.05rem;
    }

    .cta {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.85rem 1.7rem;
        border: 0;
        border-radius: 999px;
        background: var(--accent);
        color: var(--ink);
        font: inherit;
        font-weight: 700;
        text-decoration: none;
        cursor: pointer;
        transition: transform 0.15s, filter 0.15s;
    }

    .cta:hover {
        filter: brightness(1.08);
    }

    .art {
        justify-self: center;
        width: min(100%, 520px);
    }

    @media (max-width: 860px) {
        .wrap {
            grid-template-columns: minmax(0, 1fr);
            min-height: 0;
        }

        .art {
            order: -1;
            width: min(100%, 360px);
        }
    }
</style>
