<script lang="ts">
    import { ExternalLink } from "lucide-svelte";
    import { fmtDate, type AccountInfo } from "#lib/api.ts";

    let { account }: { account: AccountInfo } = $props();

    const SOURCES = {
        github: { label: "GitHub", settings: "https://github.com/settings/profile" },
        codeberg: { label: "Codeberg", settings: "https://codeberg.org/user/settings" },
    } as const;

    let source = $derived(SOURCES[account.primary_provider] ?? SOURCES.github);

    const ROLES: Record<string, { label: string; tone: string }> = {
        admin: { label: "Admin", tone: "gold" },
        beta: { label: "Beta", tone: "blue" },
        banned: { label: "Banned", tone: "red" },
    };

    let role = $derived(ROLES[account.role ?? ""] ?? { label: "Member", tone: "green" });
</script>

<section>
    <h2>Profile</h2>
    <p class="sub">Your details, taken from your {source.label} account.</p>

    <div class="card">
        <div class="head">
            {#if account.avatar_url}
                <img src={account.avatar_url} alt="" />
            {:else}
                <span class="ph">{account.username.slice(0, 1).toUpperCase()}</span>
            {/if}
            <div class="who">
                <strong>{account.username}</strong>
                <span class="role {role.tone}">{role.label}</span>
            </div>
        </div>

        <dl>
            <div>
                <dt>Username</dt>
                <dd>{account.username}</dd>
            </div>
            <div>
                <dt>Display name</dt>
                <dd>{account.name ?? "Not set on GitHub"}</dd>
            </div>
            <div>
                <dt>Email</dt>
                <dd>{account.email ?? "No email on your GitHub account"}</dd>
            </div>
            <div>
                <dt>Member since</dt>
                <dd>{fmtDate(account.created_at)}</dd>
            </div>
        </dl>

        <p class="note">
            To change your name, picture or email, update them on {source.label} and log in again.
            <a href={source.settings} target="_blank" rel="noopener">
                Open {source.label} settings <ExternalLink size={12} />
            </a>
        </p>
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
        padding: 1.25rem 1.5rem;
        border: 1px solid var(--line);
        border-radius: 18px;
        background: var(--card);
    }

    .head {
        display: flex;
        align-items: center;
        gap: 1.1rem;
        padding-bottom: 1.1rem;
        border-bottom: 1px solid var(--line);
    }

    img,
    .ph {
        width: 76px;
        height: 76px;
        border-radius: 50%;
        object-fit: cover;
    }

    .ph {
        display: grid;
        place-items: center;
        background: var(--accent);
        color: var(--ink);
        font-size: 2rem;
        font-weight: 700;
    }

    .who {
        display: grid;
        gap: 0.4rem;
        justify-items: start;
    }

    .who strong {
        font-size: 1.6rem;
        line-height: 1.1;
    }

    .role {
        padding: 0.1rem 0.8rem;
        border: 1px solid;
        border-radius: 999px;
        font-size: 0.85rem;
        font-weight: 600;
    }

    .role.green {
        border-color: rgba(46, 160, 67, 0.55);
        background: rgba(46, 160, 67, 0.18);
        color: #2f9e4a;
    }

    .role.blue {
        border-color: rgba(70, 130, 220, 0.5);
        background: rgba(70, 130, 220, 0.14);
        color: #4c86d8;
    }

    .role.gold {
        border-color: var(--accent-2);
        background: rgba(240, 198, 133, 0.16);
        color: var(--accent);
    }

    .role.red {
        border-color: rgba(220, 80, 70, 0.5);
        background: rgba(220, 80, 70, 0.14);
        color: #dc5046;
    }

    dl {
        display: grid;
        gap: 0.9rem;
        margin: 1.1rem 0;
    }

    dl div {
        display: grid;
        grid-template-columns: 150px 1fr;
        gap: 1rem;
    }

    dt {
        color: var(--muted);
    }

    dd {
        margin: 0;
        overflow-wrap: anywhere;
        font-weight: 600;
    }

    .note {
        margin: 0;
        color: var(--muted);
        font-size: 0.9rem;
    }

    .note a {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        color: var(--accent);
    }

    @media (max-width: 520px) {
        dl div {
            grid-template-columns: 1fr;
            gap: 0.1rem;
        }
    }
</style>
