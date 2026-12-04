<script lang="ts">
    import { tick } from "svelte";
    import { page } from "$app/state";
    import { goto } from "$app/navigation";
    import { X } from "lucide-svelte";
    import { api } from "#lib/api.ts";
    import { API } from "#lib/auth.svelte.ts";
    import { closeLogin, loginModal, openLogin } from "#lib/login.svelte.ts";
    import { PROVIDERS } from "#lib/providers.ts";
    import ProviderLogo from "#lib/components/logos/ProviderLogo.svelte";

    const NOTICES: Record<string, string> = {
        access_denied: "You didn't allow access, so nothing happened.",
        invalid_state: "That sign-in expired, please try again.",
        github_failed: "Something went wrong signing in with GitHub, please try again.",
        codeberg_failed: "Something went wrong signing in with Codeberg, please try again.",
        disabled: "That login isn't available right now.",
    };

    let dialog = $state<HTMLElement>();
    let opener: HTMLElement | null = null;
    let notice = $state("");
    let available = $state<string[]>(["github"]);
    let asked = false;
    let invited = $state(false);

    let providers = $derived(PROVIDERS.filter((p) => p.enabled && available.includes(p.id)));

    $effect(() => {
        const params = page.url.searchParams;
        if (!params.has("signin")) return;

        notice = NOTICES[params.get("error") ?? ""] ?? "";
        invited = params.get("invited") === "1";
        openLogin();

        const next = new URL(page.url.href);
        next.searchParams.delete("signin");
        next.searchParams.delete("error");
        next.searchParams.delete("invited");

        void goto(next.pathname + next.search + next.hash, { replaceState: true }).then(() => {
            dialog?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
        });
    });

    $effect(() => {
        if (!loginModal.open || asked) return;
        asked = true;
        api<{ providers: string[] }>("/auth/providers")
            .then((r) => (available = r.providers))
            .catch(() => {});
    });

    $effect(() => {
        if (!loginModal.open) {
            notice = "";
            invited = false;
        }
    });

    $effect(() => {
        if (!loginModal.open) return;

        opener = document.activeElement as HTMLElement | null;
        const before = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        void tick().then(() => dialog?.querySelector<HTMLElement>("[data-autofocus]")?.focus());

        return () => {
            document.body.style.overflow = before;
            opener?.focus?.();
        };
    });

    function onkeydown(e: KeyboardEvent) {
        if (!loginModal.open) return;

        if (e.key === "Escape") {
            closeLogin();
            return;
        }

        if (e.key !== "Tab" || !dialog) return;
        const items = [...dialog.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")];
        if (items.length === 0) return;
        const first = items[0]!;
        const last = items[items.length - 1]!;

        if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
        }
    }
</script>

<svelte:window {onkeydown} />

{#if loginModal.open}
    <div
        class="backdrop"
        role="presentation"
        onclick={(e) => {
            if (e.target === e.currentTarget) closeLogin();
        }}
    >
        <div class="card" role="dialog" aria-modal="true" aria-labelledby="login-title" bind:this={dialog}>
            <button class="x" type="button" aria-label="Close" onclick={closeLogin}><X size={20} /></button>

            <div class="brand">kiln</div>
            <h2 id="login-title">Sign in to Kiln</h2>
            <p class="sub">Sign in or create an account to continue</p>
            {#if invited}<div class="invited">You've been invited to Kiln. Sign in to get started.</div>{/if}

            {#if notice}<div class="notice" role="alert">{notice}</div>{/if}

            <div class="providers">
                {#each providers as p, i (p.id)}
                    <a class="provider" href={p.href(API)} data-autofocus={i === 0 ? "" : undefined}>
                        <ProviderLogo id={p.id} size={20} />
                        Continue with {p.label}
                    </a>
                {/each}
            </div>

            <p class="fine">
                {#if providers.length > 1}
                    New here? Signing in creates your account. Already have one? Use the login you signed up with, and
                    connect the others later in Settings.
                {:else}
                    New here? Signing in creates your account.
                {/if}
            </p>
            <p class="fine"><a href="/discord" target="_blank" rel="noopener">Trouble signing in?</a></p>

            <div class="line"></div>

            <p class="terms">
                By signing in, you'll be asked to accept our <a href="/legal/terms">Terms of Service</a> and
                <a href="/legal/privacy">Privacy Policy</a>.
            </p>
        </div>
    </div>
{/if}

<style>
    .backdrop {
        position: fixed;
        inset: 0;
        z-index: 200;
        display: grid;
        place-items: center;
        padding: 1rem;
        background: rgba(0, 0, 0, 0.65);
        backdrop-filter: blur(4px);
        animation: fade 0.18s ease both;
    }

    .card {
        position: relative;
        width: min(420px, 100%);
        padding: 2.25rem 2rem 1.75rem;
        border: 1px solid var(--line);
        border-radius: 20px;
        background: var(--surface);
        box-shadow: 0 30px 80px var(--shadow);
        text-align: center;
        animation: pop 0.22s cubic-bezier(0.2, 0.8, 0.2, 1) both;
    }

    .invited {
        margin: -0.5rem 0 1.1rem;
        padding: 0.7rem 0.9rem;
        border: 1px solid var(--accent-2);
        border-radius: 10px;
        background: rgba(240, 198, 133, 0.12);
        color: var(--accent);
        font-size: 0.9rem;
    }

    .x {
        position: absolute;
        top: 1rem;
        right: 1rem;
        display: grid;
        place-items: center;
        width: 34px;
        height: 34px;
        border: 0;
        border-radius: 10px;
        background: transparent;
        color: var(--fg);
        cursor: pointer;
        transition: background 0.2s;
    }

    .x:hover {
        background: var(--hover-2);
    }

    .brand {
        margin-bottom: 0.6rem;
        color: var(--accent);
        font-family: var(--font-display);
        font-size: 3rem;
        line-height: 1;
    }

    h2 {
        margin: 0 0 0.5rem;
        font-size: 1.75rem;
        font-weight: 700;
    }

    .sub {
        margin: 0 0 1.5rem;
        color: var(--muted);
    }

    .notice {
        margin: -0.5rem 0 1.1rem;
        padding: 0.7rem 0.9rem;
        border: 1px solid rgba(229, 103, 93, 0.5);
        border-radius: 10px;
        background: rgba(229, 103, 93, 0.12);
        color: #e5675d;
        font-size: 0.9rem;
        text-align: left;
    }

    .providers {
        display: grid;
        gap: 0.75rem;
    }

    .provider {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.7rem;
        height: 52px;
        border: 1px solid var(--line);
        border-radius: 10px;
        background: var(--surface-2);
        color: var(--fg);
        font-weight: 600;
        text-decoration: none;
        transition: background 0.2s, border-color 0.2s;
    }

    .provider:hover {
        border-color: var(--accent-2);
        background: var(--hover-2);
    }

    .fine {
        margin: 1.1rem 0 0;
        color: var(--muted);
        font-size: 0.88rem;
    }

    .fine + .fine {
        margin-top: 0.7rem;
    }

    .fine a,
    .terms a {
        color: var(--fg);
        font-weight: 600;
    }

    .line {
        height: 1px;
        margin: 1.4rem 0 1rem;
        background: var(--line);
    }

    .terms {
        margin: 0;
        color: var(--muted);
        font-size: 0.82rem;
        text-align: left;
    }

    @keyframes fade {
        from {
            opacity: 0;
        }
    }

    @keyframes pop {
        from {
            opacity: 0;
            transform: translateY(14px) scale(0.97);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .backdrop,
        .card {
            animation: none;
        }
    }
</style>
