<script lang="ts">
    import { onMount } from "svelte";
    import { ExternalLink, Plug } from "lucide-svelte";
    import { api, type AccountInfo, type GithubStatus } from "#lib/api.ts";
    import GitHub from "#lib/components/logos/GitHub.svelte";

    let { account }: { account: AccountInfo } = $props();

    let github = $state<GithubStatus | null>(null);

    onMount(async () => {
        try {
            github = await api<GithubStatus>("/github");
        } catch {}
    });

    let installs = $derived(github?.installations ?? []);
</script>

<section>
    <h2>Connections</h2>
    <p class="sub">Accounts linked to Kiln.</p>

    <div class="card">
        <div class="row">
            <span class="ico"><GitHub size={20} /></span>
            <span class="text">
                <strong>GitHub – {account.username}</strong>
                <small>Your login</small>
            </span>
            <span class="tag">Primary</span>
        </div>

        {#if github?.enabled}
            <div class="row">
                <span class="ico"><Plug size={20} /></span>
                <span class="text">
                    <strong>Kiln GitHub App</strong>
                    <small>
                        {installs.length
                            ? `Installed on ${installs.map((i) => i.account).join(", ")}`
                            : "Not installed, connect it when you create an app"}
                    </small>
                </span>
                <a class="link" href="https://github.com/settings/installations" target="_blank" rel="noopener">
                    Manage <ExternalLink size={13} />
                </a>
            </div>
        {/if}
    </div>
</section>

<style>
    section {
        margin-bottom: 2.5rem;
    }

    h2 {
        margin: 0;
        font-size: 1.5rem;
    }

    .sub {
        margin: 0.2rem 0 1rem;
        color: var(--muted);
    }

    .card {
        display: grid;
        gap: 0.6rem;
        padding: 0.9rem;
        border: 1px solid var(--line);
        border-radius: 18px;
        background: var(--card);
    }

    .row {
        display: flex;
        align-items: center;
        gap: 0.9rem;
        padding: 0.8rem 1rem;
        border-radius: 12px;
        background: var(--hover);
    }

    .ico {
        display: grid;
        flex: none;
        place-items: center;
        width: 36px;
        height: 36px;
    }

    .text {
        display: grid;
        flex: 1;
        min-width: 0;
    }

    small {
        color: var(--muted);
    }

    .tag {
        padding: 0.2rem 0.75rem;
        border: 1px solid var(--line);
        border-radius: 999px;
        color: var(--muted);
        font-size: 0.82rem;
        font-weight: 600;
    }

    .link {
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;
        color: var(--accent);
        font-weight: 600;
        text-decoration: none;
    }
</style>
