<script lang="ts">
    import { onMount } from "svelte";
    import { ArrowUpCircle, Check, Copy, Link2, Trash2, UserMinus } from "lucide-svelte";
    import { auth } from "../../lib/auth.svelte";
    import { confirmDialog } from "../../lib/confirm.svelte";
    import { api, copyText, errMsg, fmtDate, type Invite, type Member, type Role } from "../../lib/api";

    let { dbId, role }: { dbId: string; role: Role } = $props();

    let members = $state<Member[]>([]);
    let invites = $state<Invite[]>([]);
    let loaded = $state(false);
    let error = $state("");
    let creating = $state(false);
    let freshUrl = $state("");
    let copied = $state(false);

    let isOwner = $derived(role === "owner");

    async function load() {
        try {
            const r = await api<{ members: Member[]; invites: Invite[] }>(`/db/${dbId}/sharing`);
            members = r.members;
            invites = r.invites;
        } catch (e) {
            error = errMsg(e);
        } finally {
            loaded = true;
        }
    }

    onMount(load);

    async function createInvite() {
        creating = true;
        error = "";
        try {
            const r = await api<{ invite: { url: string } }>(`/db/${dbId}/invites`, { method: "POST" });
            freshUrl = r.invite.url;
            await load();
        } catch (e) {
            error = errMsg(e);
        } finally {
            creating = false;
        }
    }

    async function copyUrl() {
        if (await copyText(freshUrl)) {
            copied = true;
            setTimeout(() => (copied = false), 1500);
        }
    }

    async function revoke(inv: Invite) {
        const ok = await confirmDialog({
            title: "Revoke this invite?",
            message: "The link stops working immediately.",
            confirmLabel: "Revoke",
            danger: true,
        });
        if (!ok) return;

        try {
            await api(`/db/${dbId}/invites/${inv.id}`, { method: "DELETE" });
            await load();
        } catch (e) {
            error = errMsg(e);
        }
    }

    async function promote(m: Member) {
        const ok = await confirmDialog({
            title: `Make @${m.username} a manager?`,
            message:
                "They'll be able to rename the database, change its id and invite others. This can only be done once, to undo it you'd have to remove them and invite them again.",
            confirmLabel: "Promote",
        });
        if (!ok) return;

        try {
            await api(`/db/${dbId}/members/${m.user_id}`, { method: "PATCH", json: { role: "manager" } });
            await load();
        } catch (e) {
            error = errMsg(e);
        }
    }

    async function remove(m: Member) {
        const ok = await confirmDialog({
            title: `Remove @${m.username}?`,
            message:
                "They lose access in the dashboard and the API. Credentials they already copied still work until you recreate the database.",
            confirmLabel: "Remove",
            danger: true,
        });
        if (!ok) return;

        try {
            await api(`/db/${dbId}/members/${m.user_id}`, { method: "DELETE" });
            await load();
        } catch (e) {
            error = errMsg(e);
        }
    }

    const canRevoke = (inv: Invite) => isOwner || inv.created_by === auth.user?.login;
</script>

<section class="panel">
    <h2>Sharing</h2>
    <p class="note">
        Invite links work once and expire in 7 days. People who join can use the database but can't delete it.
    </p>

    {#if error}<div class="alert">{error}</div>{/if}

    <button class="btn" disabled={creating} onclick={createInvite}>
        <Link2 size={16} /> {creating ? "Creating…" : "Create invite link"}
    </button>

    {#if freshUrl}
        <div class="fresh">
            <p class="note">Copy it now, it's only shown once:</p>
            <div class="row">
                <pre class="code url">{freshUrl}</pre>
                <button class="btn sm" onclick={copyUrl}>
                    {#if copied}<Check size={15} /> Copied{:else}<Copy size={15} /> Copy{/if}
                </button>
            </div>
        </div>
    {/if}

    {#if loaded}
        <h3>People ({members.length})</h3>
        {#if members.length === 0}
            <p class="note">Nobody yet.</p>
        {:else}
            <div class="table-scroll">
                <table>
                    <thead>
                        <tr>
                            <th>User</th>
                            <th>Role</th>
                            <th>Joined</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {#each members as m (m.user_id)}
                            <tr>
                                <td>
                                    <span class="who">
                                        {#if m.avatar_url}<img src={m.avatar_url} alt="" />{/if}
                                        {m.username}
                                    </span>
                                </td>
                                <td><span class="badge {m.role === 'manager' ? 'admin' : ''}">{m.role}</span></td>
                                <td>{fmtDate(m.created_at)}</td>
                                <td>
                                    {#if isOwner}
                                        <span class="row">
                                            {#if m.role === "member"}
                                                <button class="btn ghost sm" onclick={() => promote(m)}>
                                                    <ArrowUpCircle size={14} /> Promote
                                                </button>
                                            {/if}
                                            <button class="btn danger sm" onclick={() => remove(m)}>
                                                <UserMinus size={14} /> Remove
                                            </button>
                                        </span>
                                    {/if}
                                </td>
                            </tr>
                        {/each}
                    </tbody>
                </table>
            </div>
        {/if}

        {#if invites.length}
            <h3>Open invites ({invites.length})</h3>
            <div class="table-scroll">
                <table>
                    <thead>
                        <tr>
                            <th>Created by</th>
                            <th>Created</th>
                            <th>Expires</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {#each invites as inv (inv.id)}
                            <tr>
                                <td>@{inv.created_by}</td>
                                <td>{fmtDate(inv.created_at)}</td>
                                <td>{fmtDate(inv.expires_at)}</td>
                                <td>
                                    {#if canRevoke(inv)}
                                        <button class="btn danger sm" onclick={() => revoke(inv)}>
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
    {/if}
</section>

<style>
    h3 {
        margin: 1.5rem 0 0.25rem;
        font-family: var(--font-display);
        font-weight: 400;
        font-size: 1.35rem;
    }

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

    .who {
        display: inline-flex;
        align-items: center;
        gap: 0.6rem;
        font-weight: 600;
    }

    .who img {
        width: 24px;
        height: 24px;
        border-radius: 50%;
    }
</style>