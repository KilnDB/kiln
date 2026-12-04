<script lang="ts">
    import { onMount } from "svelte";
    import { Check, Copy, ExternalLink, Eye, Share2, UserPlus } from "lucide-svelte";
    import { api, copyText, errMsg, fmtDate } from "#lib/api.ts";

    type Referral = { username: string; avatar_url: string | null; joined_at: string };
    type Data = {
        link: string;
        public: boolean;
        clicks: number;
        signups: number;
        referrals: Referral[];
    };

    let data = $state<Data | null>(null);
    let error = $state("");
    let copied = $state(false);
    let saving = $state(false);

    onMount(async () => {
        try {
            data = await api<Data>("/referrals");
        } catch (e) {
            error = errMsg(e);
        }
    });

    async function copy() {
        if (data && (await copyText(data.link))) {
            copied = true;
            setTimeout(() => (copied = false), 1500);
        }
    }

    async function share() {
        if (!data) return;
        if (navigator.share) {
            try {
                await navigator.share({ title: "Join me on Kiln", url: data.link });
            } catch {}
        } else {
            await copy();
        }
    }

    async function setPublic(value: boolean) {
        if (!data) return;
        saving = true;
        error = "";
        try {
            await api("/referrals", { method: "PATCH", json: { public: value } });
            data.public = value;
        } catch (e) {
            error = errMsg(e);
        } finally {
            saving = false;
        }
    }

    let rate = $derived(data && data.clicks > 0 ? Math.min(100, Math.round((data.signups / data.clicks) * 100)) : 0);
</script>

<div class="page-head">
    <div>
        <h1>Referrals</h1>
        <p class="sub">Share your link. When someone makes a Kiln account through it, they show up here.</p>
    </div>
</div>

{#if error}<div class="alert">{error}</div>{/if}

{#if data}
    <section class="panel">
        <h2>Your link</h2>
        <div class="row">
            <pre class="code link">{data.link}</pre>
            <button class="btn sm" onclick={copy}>
                {#if copied}<Check size={15} /> Copied{:else}<Copy size={15} /> Copy{/if}
            </button>
            <button class="btn ghost sm" onclick={share}><Share2 size={15} /> Share</button>
            <a class="btn ghost sm" href={data.link} target="_blank" rel="noopener"><ExternalLink size={15} /> Preview</a>
        </div>

        <label class="check">
            <input
                type="checkbox"
                checked={data.public}
                disabled={saving}
                onchange={(e) => setPublic(e.currentTarget.checked)}
            />
            <span>
                <strong>Show my name and picture on my link</strong>
                <small>
                    Your link opens a welcome page that says "You were invited by @{"{you}"}". Turn this off and it
                    still works, it just doesn't say who invited them.
                </small>
            </span>
        </label>

        <p class="note">
            It credits you when someone opens it and then creates a new account, on the same browser within 30 days.
            Accounts that already exist can't be credited.
        </p>
    </section>

    <div class="tiles">
        <div class="panel tile">
            <span class="ico"><Eye size={18} /></span>
            <strong>{data.clicks}</strong>
            <span>visits</span>
        </div>
        <div class="panel tile">
            <span class="ico"><UserPlus size={18} /></span>
            <strong>{data.signups}</strong>
            <span>sign-ups</span>
        </div>
        <div class="panel tile">
            <strong>{rate}%</strong>
            <span>of visits signed up</span>
        </div>
    </div>

    <h2 class="heading">People you brought in</h2>

    {#if data.referrals.length === 0}
        <p class="note">Nobody yet. Send your link to a friend and they'll appear here when they join.</p>
    {:else}
        <div class="list">
            {#each data.referrals as r (r.username + r.joined_at)}
                <div class="person">
                    {#if r.avatar_url}<img src={r.avatar_url} alt="" />{:else}<span class="ph">{r.username[0]?.toUpperCase()}</span>{/if}
                    <strong>@{r.username}</strong>
                    <small>joined {fmtDate(r.joined_at)}</small>
                </div>
            {/each}
        </div>
    {/if}

    <p class="note foot">
        You can see their username and when they joined, nothing else. Visits count once per person per day, and link
        previews don't count.
    </p>
{:else if !error}
    <p class="empty">Loading…</p>
{/if}

<style>
    .link {
        flex: 1 1 280px;
        overflow-wrap: anywhere;
        white-space: pre-wrap;
    }

    .check {
        display: flex;
        align-items: flex-start;
        gap: 0.8rem;
        margin: 1.1rem 0 0.5rem;
        cursor: pointer;
    }

    .check input {
        width: 18px;
        height: 18px;
        margin-top: 0.2rem;
        accent-color: var(--accent);
    }

    .check span {
        display: grid;
        gap: 0.15rem;
    }

    .check small {
        color: var(--muted);
    }

    .tiles {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
        gap: 1rem;
        margin-top: 1rem;
    }

    .tile {
        display: grid;
        gap: 0.1rem;
        margin: 0;
    }

    .tile strong {
        font-family: var(--font-display);
        font-size: 2.6rem;
        font-weight: 400;
        line-height: 1.05;
    }

    .tile span:not(.ico) {
        color: var(--muted);
    }

    .ico {
        color: var(--accent);
    }

    .heading {
        margin: 2rem 0 0.9rem;
    }

    .list {
        display: grid;
        gap: 0.6rem;
    }

    .person {
        display: flex;
        align-items: center;
        gap: 0.85rem;
        padding: 0.75rem 1rem;
        border: 1px solid var(--line);
        border-radius: 14px;
        background: var(--card);
    }

    .person img,
    .ph {
        width: 38px;
        height: 38px;
        border-radius: 50%;
        object-fit: cover;
    }

    .ph {
        display: grid;
        place-items: center;
        background: var(--accent);
        color: var(--ink);
        font-weight: 700;
    }

    .person small {
        margin-left: auto;
        color: var(--muted);
    }

    .foot {
        margin-top: 1.5rem;
    }
</style>
