<script lang="ts">
    import { onMount } from "svelte";
    import { Check, Copy, FlaskConical, Trash2 } from "lucide-svelte";
    import { api, copyText, errMsg, fmtDate } from "../../../../lib/api";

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

    async function create() {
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
        } catch (e) {
            error = errMsg(e);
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
</script>

<div class="page-head">
    <div>
        <h1>Beta invites</h1>
        <p class="sub">A one-time link for one email. They log in with GitHub and get beta access.</p>
    </div>
</div>

{#if error}<div class="alert">{error}</div>{/if}

<section class="panel">
    <h2>New invite</h2>
    <div class="row">
        <label class="field">
            <span>Email</span>
            <input type="email" bind:value={email} placeholder="friend@example.com" />
        </label>
        <label class="field">
            <span>Note (optional)</span>
            <input bind:value={note} placeholder="who is this?" maxlength="200" />
        </label>
        <label class="field" style="flex: 0 1 110px">
            <span>Days valid</span>
            <input type="number" min="1" max="30" bind:value={days} />
        </label>
        <button class="btn" disabled={creating || !email.trim()} onclick={create}>
            <FlaskConical size={16} /> {creating ? "Creating…" : "Create link"}
        </button>
    </div>
    <p class="note" style="margin-top: 0.75rem">
        They need a GitHub account where that email is verified. Kiln can't send email, so copy the link and send it
        yourself.
    </p>

    {#if fresh}
        <div class="fresh">
            <p class="note">Link for {fresh.email}. Copy it now, it's only shown once:</p>
            <div class="row">
                <pre class="code url">{fresh.url}</pre>
                <button class="btn sm" onclick={copy}>
                    {#if copied}<Check size={15} /> Copied{:else}<Copy size={15} /> Copy{/if}
                </button>
            </div>
        </div>
    {/if}
</section>

<section class="panel">
    <h2>Invites</h2>
    {#if !loaded}
        <p class="empty">Loading…</p>
    {:else if invites.length === 0}
        <p class="note">No invites yet.</p>
    {:else}
        <div class="table-scroll" style="margin-top: 0">
            <table>
                <thead>
                    <tr>
                        <th>Email</th>
                        <th>Status</th>
                        <th>Note</th>
                        <th>Created by</th>
                        <th>When</th>
                        <th></th>
                    </tr>
                </thead>
                <tbody>
                    {#each invites as i (i.id)}
                        <tr>
                            <td>{i.email}</td>
                            <td>
                                <span class="badge {i.status === 'used' ? 'running' : i.status === 'pending' ? 'paused' : ''}">
                                    {i.status}
                                </span>
                            </td>
                            <td>{i.note ?? ""}</td>
                            <td>{i.created_by ? `@${i.created_by}` : ""}</td>
                            <td>
                                {#if i.used_at}
                                    used {fmtDate(i.used_at)}{i.used_by ? ` by @${i.used_by}` : ""}
                                {:else}
                                    expires {fmtDate(i.expires_at)}
                                {/if}
                            </td>
                            <td>
                                {#if i.status !== "used"}
                                    <button class="btn danger sm" onclick={() => revoke(i)}>
                                        <Trash2 size={14} /> Revoke
                                    </button>
                                {/if}
                            </td>
                        </tr>
                    {/each}
                </tbody>
            </table>
        </div>
    {/if}
</section>

<style>
    .fresh {
        margin-top: 1rem;
        padding: 1rem;
        border: 2px solid var(--accent);
        border-radius: 16px;
    }

    .fresh p {
        margin: 0 0 0.5rem;
    }

    .url {
        flex: 1 1 280px;
        overflow-wrap: anywhere;
        white-space: pre-wrap;
    }
</style>
