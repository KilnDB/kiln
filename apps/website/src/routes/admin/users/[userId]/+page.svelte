<script lang="ts">
    import { onMount } from "svelte";
    import { page } from "$app/state";
    import { goto } from "$app/navigation";
    import { ArrowLeft, ExternalLink, Trash2 } from "lucide-svelte";
    import { ApiError, api, errMsg, fmtBytes, fmtDate, type Db } from "#lib/api.ts";
    import { auth } from "#lib/auth.svelte.ts";
    import { confirmDialog } from "#lib/confirm.svelte.ts";
    import LimitRow from "#lib/components/LimitRow.svelte";
    import DbLogo from "#lib/components/logos/DbLogo.svelte";
    import RoleBadge from "#lib/components/RoleBadge.svelte";
    import MergePanel from "#lib/components/admin/MergePanel.svelte";

    type Eff = number | null;
    type Ov = number | null | "inherit";
    type Triple<T> = { databases: T; apps: T; cdn_bytes: T };

    type Profile = {
        id: string;
        github_id: string;
        username: string;
        name: string | null;
        email: string | null;
        avatar_url: string | null;
        role: string | null;
        created_at: string;
        tos_accepted_at?: string | null;
    };

    type Detail = {
        user: Profile;
        databases: Db[];
        imageCount: number;
        plan: string;
        limits: { plan: Triple<Eff>; overrides: Triple<Ov>; effective: Triple<Eff> };
        usage: Triple<number>;
    };

    type Img = {
        id: string;
        name: string;
        kind: string;
        created_at: string;
        variants?: Record<string, { bytes?: number }>;
    };

    let userId = $derived(page.params.userId ?? "");

    let detail = $state<Detail | null>(null);
    let error = $state("");
    let busy = $state("");

    let ovDatabases = $state<Ov>("inherit");
    let ovApps = $state<Ov>("inherit");
    let ovCdn = $state<Ov>("inherit");
    let limitsMsg = $state("");

    let imgs = $state<Img[]>([]);
    let imgMore = $state(false);
    let imgLoading = $state(false);

    let confirmName = $state("");
    let leftovers = $state("");

    let isSelf = $derived(!!detail && auth.user?.login === detail.user.username);
    let role = $derived(detail?.user.role ?? null);

    async function load() {
        try {
            const r = await api<Detail>(`/admin/users/${userId}`);
            detail = r;
            ovDatabases = r.limits.overrides.databases;
            ovApps = r.limits.overrides.apps;
            ovCdn = r.limits.overrides.cdn_bytes;
        } catch (e) {
            error = errMsg(e);
        }
    }

    async function loadImgs(reset = false) {
        imgLoading = true;
        try {
            const r = await api<{ images: Img[]; hasMore: boolean }>(
                `/admin/users/${userId}/images?limit=12&offset=${reset ? 0 : imgs.length}`,
            );
            imgs = reset ? r.images : [...imgs, ...r.images];
            imgMore = r.hasMore;
        } catch (e) {
            error = errMsg(e);
        } finally {
            imgLoading = false;
        }
    }

    onMount(async () => {
        await load();
        await loadImgs(true);
    });

    const ROLES = [
        { label: "Member", value: null },
        { label: "Beta", value: "beta" },
        { label: "Admin", value: "admin" },
        { label: "Banned", value: "banned" },
    ] as const;

    async function setRole(next: (typeof ROLES)[number]) {
        if (!detail || next.value === role) return;
        const name = `@${detail.user.username}`;

        const copy =
            next.value === "banned"
                ? {
                      title: `Ban ${name}?`,
                      message: "They'll be locked out of the dashboard and the API, and their running databases will be paused.",
                      confirmLabel: "Ban",
                      danger: true,
                  }
                : next.value === "admin"
                  ? {
                        title: `Make ${name} an admin?`,
                        message: "Admins can see and change everyone's databases and files.",
                        confirmLabel: "Make admin",
                        danger: true,
                    }
                  : next.value === "beta"
                    ? {
                          title: `Make ${name} a beta tester?`,
                          message: "They get the beta plan's limits for databases, apps and CDN storage.",
                          confirmLabel: "Make beta",
                          danger: false,
                      }
                    : {
                          title: `Make ${name} a regular member?`,
                          message:
                              role === "banned"
                                  ? "They get their access back. Their paused databases stay paused until they start them."
                                  : role === "admin"
                                    ? "They lose access to the admin area."
                                    : "They go back to the standard plan's limits. Nothing they have is deleted.",
                          confirmLabel: "Make member",
                          danger: false,
                      };

        if (!(await confirmDialog(copy))) return;

        busy = "role";
        error = "";
        try {
            await api(`/admin/users/${userId}/role`, { method: "PATCH", json: { role: next.value } });
            await load();
        } catch (e) {
            error = errMsg(e);
        } finally {
            busy = "";
        }
    }

    async function saveLimits() {
        busy = "limits";
        limitsMsg = "";
        error = "";
        try {
            await api(`/admin/users/${userId}/limits`, {
                method: "PATCH",
                json: { databases: ovDatabases, apps: ovApps, cdn_bytes: ovCdn },
            });
            await load();
            limitsMsg = "Saved.";
        } catch (e) {
            error = errMsg(e);
        } finally {
            busy = "";
        }
    }

    const show = (used: number, limit: Eff, bytes = false) => {
        const f = (n: number) => (bytes ? fmtBytes(n) : String(n));
        return `${f(used)} used, ${limit === null ? "unlimited" : `limit ${f(limit)}`}`;
    };

    /* ---------- files ---------- */
    const sizeOf = (i: Img) => Object.values(i.variants ?? {}).reduce((sum, v) => sum + (v?.bytes ?? 0), 0);

    async function removeImg(i: Img) {
        const ok = await confirmDialog({
            title: `Delete ${i.name}?`,
            message: "The file is removed from the CDN for good.",
            confirmLabel: "Delete",
            danger: true,
        });
        if (!ok) return;

        try {
            await api(`/admin/images/${i.id}`, { method: "DELETE" });
            imgs = imgs.filter((x) => x.id !== i.id);
            if (detail) detail.imageCount = Math.max(0, detail.imageCount - 1);
        } catch (e) {
            error = errMsg(e);
        }
    }

    async function deleteUser(force = false) {
        busy = "delete";
        error = "";
        leftovers = "";
        try {
            await api(`/admin/users/${userId}`, { method: "DELETE", json: { confirm: confirmName, force } });
            await goto("/admin/users");
        } catch (e) {
            if (e instanceof ApiError && e.status === 502) leftovers = e.detail ?? e.message;
            else error = errMsg(e);
        } finally {
            busy = "";
        }
    }
</script>

<a class="back" href="/admin/users"><ArrowLeft size={15} /> Users</a>

{#if error}<div class="alert">{error}</div>{/if}

{#if !detail}
    {#if !error}<p class="muted">Loading…</p>{/if}
{:else}
    {@const u = detail.user}

    <section class="card hero">
        {#if u.avatar_url}<img src={u.avatar_url} alt="" />{:else}<span class="ph">{u.username[0]?.toUpperCase()}</span>{/if}

        <div class="info">
            <h1>{u.username}</h1>
            <div class="tags">
                <RoleBadge role={u.role} />
                <span class="chip">{detail.plan} plan</span>
                <span class="chip">id {u.id}</span>
                {#if isSelf}<span class="chip red">that's you</span>{/if}
            </div>
            <p class="muted">
                {u.email ?? "no email"} · joined {fmtDate(u.created_at)}
                {#if u.tos_accepted_at}· accepted the terms {fmtDate(u.tos_accepted_at)}{:else}· hasn't accepted the terms{/if}
            </p>
        </div>

        <a class="btn ghost sm" href={`https://github.com/${u.username}`} target="_blank" rel="noopener">
            GitHub <ExternalLink size={14} />
        </a>
    </section>

    <div class="tiles">
        <div class="card tile"><strong>{detail.databases.length}</strong><span>databases</span></div>
        <div class="card tile"><strong>{detail.imageCount}</strong><span>CDN files</span></div>
        <div class="card tile"><strong>{detail.usage.apps}</strong><span>apps</span></div>
        <div class="card tile"><strong>{fmtBytes(detail.usage.cdn_bytes)}</strong><span>stored</span></div>
    </div>

    <div class="cols">
        <div class="main">
            <h2 class="section-title">Databases</h2>
            {#if detail.databases.length === 0}
                <p class="muted">None.</p>
            {:else}
                <div class="dbs">
                    {#each detail.databases as d (d.id)}
                        <a class="card db" href={`/admin/databases/${d.id}`}>
                            <DbLogo type={d.type} size={26} />
                            <span class="dn">
                                <strong>{d.name}</strong>
                                <small>{d.type} · port {d.port}</small>
                            </span>
                            <span class="badge {d.status}">{d.status}</span>
                        </a>
                    {/each}
                </div>
            {/if}

            <h2 class="section-title">Files</h2>
            {#if imgs.length === 0}
                <p class="muted">None.</p>
            {:else}
                <div class="files card">
                    {#each imgs as i (i.id)}
                        <div class="file">
                            <span class="fn">
                                <strong>{i.name}</strong>
                                <small>{i.kind} · {fmtBytes(sizeOf(i))} · {fmtDate(i.created_at)}</small>
                            </span>
                            <button class="btn danger sm" onclick={() => removeImg(i)}><Trash2 size={14} /></button>
                        </div>
                    {/each}
                </div>
                {#if imgMore}
                    <button class="btn ghost sm" style="margin-top: 0.75rem" disabled={imgLoading} onclick={() => loadImgs(false)}>
                        {imgLoading ? "Loading…" : "Load more"}
                    </button>
                {/if}
            {/if}
        </div>

        <aside class="side">
            <h2 class="section-title">Role</h2>
            <div class="card">
                <div class="seg" role="group" aria-label="Role">
                    {#each ROLES as r (r.label)}
                        <button
                            type="button"
                            class:on={r.value === role}
                            class:bad={r.value === "banned"}
                            disabled={busy === "role" || isSelf}
                            onclick={() => setRole(r)}
                        >
                            {r.label}
                        </button>
                    {/each}
                </div>
                {#if isSelf}<p class="note">You can't change your own role.</p>{/if}
            </div>

            <h2 class="section-title">Limits</h2>
            <div class="card">
                <p class="note">Anything set here replaces their {detail.plan} plan, for them only.</p>

                {#key detail}
                    <LimitRow label="Databases" kind="count" allowInherit bind:value={ovDatabases} />
                    <p class="note">{show(detail.usage.databases, detail.limits.effective.databases)}</p>

                    <LimitRow label="Apps" kind="count" allowInherit bind:value={ovApps} />
                    <p class="note">{show(detail.usage.apps, detail.limits.effective.apps)}</p>

                    <LimitRow label="CDN storage" kind="bytes" allowInherit bind:value={ovCdn} />
                    <p class="note">{show(detail.usage.cdn_bytes, detail.limits.effective.cdn_bytes, true)}</p>
                {/key}

                <div class="row" style="margin-top: 1rem">
                    <button class="btn" disabled={busy === "limits"} onclick={saveLimits}>
                        {busy === "limits" ? "Saving…" : "Save limits"}
                    </button>
                    {#if limitsMsg}<span class="note ok">{limitsMsg}</span>{/if}
                </div>
            </div>

            <h2 class="section-title">Merge accounts</h2>
            <MergePanel target={{ id: u.id, username: u.username }} onmerged={load} />

            {#if u.role !== "admin" && !isSelf}
                <h2 class="section-title">Danger zone</h2>
                <div class="card danger-zone">
                    <p class="note">
                        Deletes @{u.username} and everything of theirs: databases and their data, apps, CDN files, shares,
                        API key and login history. They can log in again later, as a brand-new account.
                    </p>

                    {#if leftovers}
                        <div class="alert" style="white-space: pre-line">
                            Some things couldn't be removed, so nothing else was deleted:
                            {leftovers}
                        </div>
                        <button class="btn danger" disabled={busy === "delete"} onclick={() => deleteUser(true)}>
                            Delete anyway, leaving those behind
                        </button>
                    {/if}

                    <label class="field" style="margin-top: 0.75rem">
                        <span>Type <code>{u.username}</code> to confirm</span>
                        <input bind:value={confirmName} autocomplete="off" spellcheck="false" />
                    </label>
                    <button
                        class="btn danger"
                        style="margin-top: 0.75rem"
                        disabled={busy === "delete" || confirmName !== u.username}
                        onclick={() => deleteUser()}
                    >
                        <Trash2 size={16} /> {busy === "delete" ? "Deleting…" : "Delete user"}
                    </button>
                </div>
            {/if}
        </aside>
    </div>
{/if}

<style>
    .back {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        margin-bottom: 1.25rem;
        color: var(--muted);
        text-decoration: none;
    }

    .back:hover {
        color: var(--fg);
    }

    .hero {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 1.25rem;
    }

    .hero img,
    .ph {
        flex: none;
        width: 92px;
        height: 92px;
        border-radius: 50%;
        object-fit: cover;
    }

    .ph {
        display: grid;
        place-items: center;
        background: var(--accent);
        color: var(--ink);
        font-size: 2.4rem;
        font-weight: 700;
    }

    .info {
        flex: 1;
        min-width: 220px;
    }

    h1 {
        margin: 0;
        font-family: var(--font-display);
        font-size: 2.6rem;
        font-weight: 400;
        line-height: 1;
    }

    .tags {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
        margin: 0.7rem 0;
    }

    .info p {
        margin: 0;
        font-size: 0.9rem;
    }

    .tiles {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 0.75rem;
        margin-top: 1rem;
    }

    .tile {
        display: grid;
        padding: 0.9rem 1.2rem;
    }

    .tile strong {
        font-family: var(--font-display);
        font-size: 2rem;
        font-weight: 400;
        line-height: 1.1;
    }

    .tile span {
        color: var(--muted);
        font-size: 0.85rem;
    }

    .cols {
        display: grid;
        grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
        gap: 0 2rem;
    }

    .dbs {
        display: grid;
        gap: 0.6rem;
    }

    .db {
        display: flex;
        align-items: center;
        gap: 0.9rem;
        padding: 0.85rem 1.1rem;
    }

    .dn {
        display: grid;
        flex: 1;
        min-width: 0;
    }

    small {
        color: var(--muted);
    }

    .files {
        display: grid;
        gap: 0;
        padding: 0.3rem 1.1rem;
    }

    .file {
        display: flex;
        align-items: center;
        gap: 1rem;
        padding: 0.7rem 0;
        border-top: 1px solid var(--line);
    }

    .file:first-child {
        border-top: 0;
    }

    .fn {
        display: grid;
        flex: 1;
        min-width: 0;
    }

    .fn strong {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .seg {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 0.3rem;
        padding: 0.3rem;
        border: 1px solid var(--line);
        border-radius: 14px;
        background: var(--bg);
    }

    .seg button {
        padding: 0.55rem 0.3rem;
        border: 0;
        border-radius: 10px;
        background: transparent;
        color: var(--muted);
        font: inherit;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.15s, color 0.15s;
    }

    .seg button:hover:not(:disabled) {
        color: var(--fg);
        background: var(--hover);
    }

    .seg button.on {
        background: var(--accent);
        color: var(--ink);
    }

    .seg button.on.bad {
        background: var(--admin);
        color: #fff;
    }

    .seg button:disabled {
        cursor: not-allowed;
        opacity: 0.6;
    }

    .ok {
        color: #2f9e4a;
    }

    .danger-zone {
        border-color: rgba(255, 107, 97, 0.4);
    }

    @media (max-width: 960px) {
        .cols {
            grid-template-columns: 1fr;
        }
    }
</style>
