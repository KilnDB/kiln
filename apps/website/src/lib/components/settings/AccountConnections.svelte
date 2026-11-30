<script lang="ts">
    import { onMount } from "svelte";
    import { ExternalLink, Plug } from "lucide-svelte";
    import { API } from "#lib/auth.svelte.ts";
    import { api, errMsg, type AccountInfo, type GithubStatus } from "#lib/api.ts";
    import { confirmDialog } from "#lib/confirm.svelte.ts";
    import ProviderLogo from "#lib/components/logos/ProviderLogo.svelte";
    import { PROVIDERS } from "#lib/providers.ts";

    let { account, onchange }: { account: AccountInfo; onchange: () => void } = $props();

    let github = $state<GithubStatus | null>(null);
    let available = $state<string[]>([]);
    let error = $state("");

    onMount(async () => {
        try {
            available = (await api<{ providers: string[] }>("/auth/providers")).providers;
            github = await api<GithubStatus>("/github");
        } catch {}
    });

    let rows = $derived(
        PROVIDERS.map((p) => ({
            ...p,
            linked: account.identities.find((i) => i.provider === p.id) ?? null,
        })).filter((p) => p.linked || (p.enabled && available.includes(p.id))),
    );

    let installs = $derived(github?.installations ?? []);
    let hasGithub = $derived(account.identities.some((i) => i.provider === "github"));
    let canDisconnect = $derived(account.identities.length > 1);

    async function disconnect(id: string, label: string) {
        const ok = await confirmDialog({
            title: `Disconnect ${label}?`,
            message:
                id === "github"
                    ? "You won't be able to use your private GitHub repos until you connect it again."
                    : "You can still log in with your other connection.",
            confirmLabel: "Disconnect",
            danger: true,
        });
        if (!ok) return;

        error = "";
        try {
            await api(`/account/identities/${id}`, { method: "DELETE" });
            onchange();
        } catch (e) {
            error = errMsg(e);
        }
    }
</script>

<section>
    <h2>Connections</h2>
    <p class="sub">Logins linked to this Kiln account. Any of them gets you in.</p>

    {#if error}<div class="alert">{error}</div>{/if}

    <div class="card">
        {#each rows as r (r.id)}
            <div class="row">
                <span class="ico"><ProviderLogo id={r.id} size={20} /></span>
                <span class="text">
                    <strong>{r.label}{r.linked ? ` – ${r.linked.username}` : ""}</strong>
                    <small>{r.linked ? (r.id === account.primary_provider ? "Your profile comes from here" : "Connected") : "Not connected"}</small>
                </span>

                {#if r.linked}
                    {#if r.id === account.primary_provider}<span class="tag">Primary</span>{/if}
                    {#if canDisconnect}
                        <button class="btn danger sm" onclick={() => disconnect(r.id, r.label)}>Disconnect</button>
                    {/if}
                {:else}
                    <a class="btn sm" href={`${API}/auth/${r.id}?link=1`}>Connect</a>
                {/if}
            </div>
        {/each}

        {#if hasGithub && github?.enabled}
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
