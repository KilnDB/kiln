<script lang="ts">
    import { onMount } from "svelte";
    import { Check, Clock, Copy, FlaskConical, Mail, StickyNote, Trash2, User } from "lucide-svelte";
    import { api, copyText, errMsg, fmtDate } from "#lib/api.ts";
    import { adminLayout } from "#lib/adminLayout.svelte.ts";
    import AdminCard from "#lib/components/admin/AdminCard.svelte";
    import IconButton from "#lib/components/admin/IconButton.svelte";
    import PageHead from "#lib/components/admin/PageHead.svelte";

    type Invite = {
        id: string;
        email: string;
        note: string | null;
        created_by: string | null;
        used_by: string | null;
        created_at: string;
        expires_at: string;
        used_at: string | null;
        status: "pending" | "used" | "expired";
    };

    let invites = $state<Invite[]>([]);
    let loaded = $state(false);
    let error = $state("");

    let email = $state("");
    let note = $state("");
    let days = $state(7);
    let creating = $state(false);

    let fresh = $state<{ email: string; url: string } | null>(null);
    let copied = $state(false);

    async function load() {
        try {
            invites = (await api<{ invites: Invite[] }>("/admin/beta")).invites;
        } catch (e) {
            error = errMsg(e);
        } finally {
            loaded = true;
        }
    }

    onMount(load);

    async function create(e: SubmitEvent) {
        e.preventDefault();
        creating = true;
        error = "";
        try {
            const r = await api<{ invite: { email: string; url: string } }>("/admin/beta", {
                method: "POST",
                json: { email, note: note || undefined, days },
            });
            fresh = { email: r.invite.email, url: r.invite.url };
            email = "";
            note = "";
            await load();
        } catch (err) {
            error = errMsg(err);
        } finally {
            creating = false;
        }
    }

    async function copy() {
        if (fresh && (await copyText(fresh.url))) {
            copied = true;
            setTimeout(() => (copied = false), 1500);
        }
    }

    async function revoke(i: Invite) {
        try {
            await api(`/admin/beta/${i.id}`, { method: "DELETE" });
            await load();
        } catch (e) {
            error = errMsg(e);
        }
    }

    const TONE = { pending: "paused", used: "running", expired: "" } as const;
</script>

<PageHead title="Beta invites" subtitle="A one-time link for one email. They log in with GitHub and get beta access." />

{#if error}<div class="alert">{error}</div>{/if}

<form class="card" onsubmit={create}>
    <div class="row">
        <label class="field">
            <span>Email</span>
            <input type="email" bind:value={email} placeholder="friend@example.com" required />
        </label>
        <label class="field">
            <span>Note (optional)</span>
            <input bind:value={note} placeholder="who is this?" maxlength="200" />
        </label>
        <label class="field" style="flex: 0 1 110px">
            <span>Days valid</span>
            <input type="number" min="1" max="30" bind:value={days} />
        </label>
        <button class="btn" disabled={creating || !email.trim()}>
            <FlaskConical size={16} /> {creating ? "Creating…" : "Create link"}
        </button>
    </div>
    <p class="note">
        They need a GitHub account where that email is verified. Kiln can't send email, so copy the link and send it
        yourself.
    </p>

    {#if fresh}
        <div class="fresh">
            <p class="note">Link for {fresh.email}. Copy it now, it's only shown once:</p>
            <div class="row">
                <pre class="code url">{fresh.url}</pre>
                <button type="button" class="btn sm" onclick={copy}>
                    {#if copied}<Check size={15} /> Copied{:else}<Copy size={15} /> Copy{/if}
                </button>
            </div>
        </div>
    {/if}
</form>

<h2 class="section-title">Invites</h2>

{#if !loaded}
    <p class="muted">Loading…</p>
{:else if invites.length === 0}
    <p class="muted">No invites yet.</p>
{:else}
    <div class="items" class:list={adminLayout.value === "list"}>
        {#each invites as i (i.id)}
            <AdminCard layout={adminLayout.value}>
                {#snippet buttons()}
                    {#if i.status !== "used"}
                        <IconButton title="Revoke" tone="red" icon={Trash2} onclick={() => revoke(i)} />
                    {/if}
                {/snippet}

                {#snippet preview()}
                    <FlaskConical size={34} />
                {/snippet}

                <span class="field name"><Mail size={15} /> {i.email}</span>
                <span class="field end"><span class="badge {TONE[i.status]}">{i.status}</span></span>

                <span class="field">
                    <Clock size={15} />
                    {#if i.used_at}
                        used {fmtDate(i.used_at)}{i.used_by ? ` by @${i.used_by}` : ""}
                    {:else}
                        {i.status === "expired" ? "expired" : "expires"} {fmtDate(i.expires_at)}
                    {/if}
                </span>
                <span class="field end"><User size={15} /> {i.created_by ? `@${i.created_by}` : "unknown"}</span>

                {#if i.note}<span class="field muted"><StickyNote size={15} /> {i.note}</span>{/if}
            </AdminCard>
        {/each}
    </div>
{/if}

<style>
    .fresh {
        margin-top: 1rem;
        padding: 1rem;
        border: 2px solid var(--accent);
        border-radius: 14px;
    }

    .fresh p {
        margin: 0 0 0.5rem;
    }

    .url {
        flex: 1 1 280px;
        overflow-wrap: anywhere;
        white-space: pre-wrap;
    }

    .items {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(28rem, 1fr));
        gap: 1rem;
    }

    .items.list {
        grid-template-columns: 1fr;
        gap: 0.6rem;
    }

    .muted {
        color: var(--muted);
    }

    @media (max-width: 600px) {
        .items {
            grid-template-columns: 1fr;
        }
    }
</style>
