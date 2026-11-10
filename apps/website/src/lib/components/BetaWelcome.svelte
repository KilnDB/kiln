<script lang="ts">
    import { page } from "$app/state";
    import { goto } from "$app/navigation";
    import { FlaskConical } from "lucide-svelte";
    import { auth } from "../../lib/auth.svelte";
    import { api, fmtBytes, type UsageInfo } from "../../lib/api";

    let data = $state<UsageInfo | null>(null);

    let open = $derived(page.url.searchParams.get("welcome") === "beta" && auth.user?.role === "beta");

    $effect(() => {
        if (open && !data) {
            api<UsageInfo>("/usage")
                .then((d) => (data = d))
                .catch(() => {});
        }
    });

    const count = (n: number | null) => (n === null ? "Unlimited" : String(n));
    const size = (n: number | null) => (n === null ? "Unlimited" : fmtBytes(n));

    function close() {
        goto(page.url.pathname, { replaceState: true });
    }
</script>

{#if open}
    <div class="backdrop" role="presentation">
        <div class="box" role="dialog" aria-modal="true" aria-labelledby="beta-title">
            <div class="icon"><FlaskConical size={28} /></div>
            <h3 id="beta-title">Thank you for trying out the beta!</h3>
            <p>You now have <strong>beta access</strong>. Here's what you can use while you test:</p>

            {#if data}
                <ul>
                    <li><strong>{count(data.limits.databases)}</strong> databases</li>
                    <li><strong>{count(data.limits.apps)}</strong> apps</li>
                    <li><strong>{size(data.limits.cdn_bytes)}</strong> of CDN storage</li>
                </ul>
            {/if}

            <p class="note">
                These limits can change during the beta. If something breaks or feels off, please tell us on our
                <a href="/discord" target="_blank" rel="noopener">Discord</a>.
            </p>

            <button class="btn" onclick={close}>Let's go</button>
        </div>
    </div>
{/if}

<style>
    .backdrop {
        position: fixed;
        inset: 0;
        z-index: 100;
        display: grid;
        place-items: center;
        padding: 1rem;
        background: rgba(0, 0, 0, 0.6);
        backdrop-filter: blur(4px);
    }

    .box {
        width: min(460px, 100%);
        padding: 2rem 1.75rem;
        border: 2px solid var(--accent-2);
        border-radius: 24px;
        background: var(--card);
        text-align: center;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.5);
    }

    .icon {
        display: inline-grid;
        place-items: center;
        width: 60px;
        height: 60px;
        margin-bottom: 0.75rem;
        border: 2px solid var(--accent-2);
        border-radius: 50%;
        color: var(--accent);
    }

    h3 {
        margin: 0 0 0.6rem;
        font-family: var(--font-display);
        font-weight: 400;
        font-size: 2rem;
        line-height: 1.1;
    }

    p {
        margin: 0 0 0.9rem;
        color: var(--muted);
    }

    strong {
        color: var(--fg);
    }

    ul {
        margin: 0 0 1rem;
        padding: 0.75rem 1rem;
        list-style: none;
        border: 2px solid var(--line);
        border-radius: 14px;
        text-align: left;
    }

    li {
        padding: 0.2rem 0;
        color: var(--muted);
    }

    a {
        color: var(--accent);
    }
</style>
