<script lang="ts">
    import { onMount } from "svelte";
    import { page } from "$app/state";
    import { ArrowLeft, ExternalLink, Trash2 } from "lucide-svelte";
    import Select from "#lib/components/Select.svelte";
    import { confirmDialog } from "../../../../../lib/confirm.svelte";
    import { api, errMsg, fmtDate, type CdnImage, type Db } from "../../../../../lib/api";

    type Profile = {
        id: string;
        github_id: string;
        username: string;
        name: string | null;
        email: string | null;
        avatar_url: string | null;
        role: string | null;
        created_at: string;
    };

    type RoleKey = "none" | "admin" | "banned";

    const ROLES: { value: RoleKey; label: string }[] = [
        { value: "none", label: "No role" },
        { value: "admin", label: "Admin" },
        { value: "banned", label: "Banned" },
    ];

    const LIMIT = 24;
    const userId = page.params.userId ?? "";

    let user = $state<Profile | null>(null);
    let databases = $state<Db[]>([]);
    let imageCount = $state(0);
    let images = $state<CdnImage[]>([]);
    let hasMore = $state(false);
    let loadingMore = $state(false);
    let error = $state("");

    let roleChoice = $state<RoleKey>("none");
    let savingRole = $state(false);
    let roleMsg = $state("");

    let currentRole = $derived<RoleKey>(user?.role === "admin" || user?.role === "banned" ? user.role : "none");

    const variants = (img: CdnImage) =>
        Object.entries(img.variants).sort(([, a], [, b]) => a.width - b.width);

    async function loadProfile() {
        const r = await api<{ user: Profile; databases: Db[]; imageCount: number }>(`/admin/users/${userId}`);
        user = r.user;
        databases = r.databases;
        imageCount = r.imageCount;
        roleChoice = r.user.role === "admin" || r.user.role === "banned" ? r.user.role : "none";
    }

    async function loadImages() {
        loadingMore = true;
        try {
            const r = await api<{ images: CdnImage[]; hasMore: boolean }>(
                `/admin/users/${userId}/images?limit=${LIMIT}&offset=${images.length}`,
            );
            images = [...images, ...r.images];
            hasMore = r.hasMore;
        } catch (e) {
            error = errMsg(e);
        } finally {
            loadingMore = false;
        }
    }

    onMount(async () => {
        try {
            await loadProfile();
            await loadImages();
        } catch (e) {
            error = errMsg(e);
        }
    });

    async function saveRole() {
        if (!user || roleChoice === currentRole) return;

        const name = `@${user.username}`;
        const copy =
            roleChoice === "banned"
                ? {
                      title: `Ban ${name}?`,
                      message: "They'll be locked out of the dashboard and the API, and their running databases will be paused.",
                      confirmLabel: "Ban",
                      danger: true,
                  }
                : roleChoice === "admin"
                  ? {
                        title: `Make ${name} an admin?`,
                        message: "Admins can see and change everyone's databases and files.",
                        confirmLabel: "Make admin",
                        danger: true,
                    }
                  : {
                        title: `Remove ${currentRole === "banned" ? "the ban from" : "admin from"} ${name}?`,
                        message:
                            currentRole === "banned"
                                ? "They get their access back. Their paused databases stay paused until they start them."
                                : "They lose access to the admin dashboard.",
                        confirmLabel: currentRole === "banned" ? "Unban" : "Remove admin",
                        danger: false,
                    };

        if (!(await confirmDialog(copy))) return;

        savingRole = true;
        error = "";
        roleMsg = "";
        try {
            const r = await api<{ paused: number; failed: number }>(`/admin/users/${userId}/role`, {
                method: "PATCH",
                json: { role: roleChoice === "none" ? null : roleChoice },
            });
            roleMsg =
                "Role saved." +
                (r.paused ? ` Paused ${r.paused} running database${r.paused === 1 ? "" : "s"}.` : "") +
                (r.failed ? ` ${r.failed} could not be paused.` : "");
            await loadProfile();
        } catch (e) {
            error = errMsg(e);
        } finally {
            savingRole = false;
        }
    }

    async function removeImage(img: CdnImage) {
        const ok = await confirmDialog({
            title: "Delete this image?",
            message: `This removes it from @${user?.username}'s CDN and its links stop working.`,
            confirmLabel: "Delete",
            danger: true,
        });
        if (!ok) return;

        try {
            await api(`/admin/images/${img.id}`, { method: "DELETE" });
            images = images.filter((i) => i.id !== img.id);
            imageCount -= 1;
        } catch (e) {
            error = errMsg(e);
        }
    }
</script>

<a class="back" href="/dashboard/admin"><ArrowLeft size={16} /> Users</a>

{#if error}<div class="alert">{error}</div>{/if}

{#if !user}
    {#if !error}<p class="empty">Loading…</p>{/if}
{:else}
    <div class="page-head">
        <div class="who">
            {#if user.avatar_url}<img src={user.avatar_url} alt="" />{/if}
            <div>
                <h1>{user.username}</h1>
                <p class="sub">
                    user id {user.id} · github id {user.github_id} · joined {fmtDate(user.created_at)}
                </p>
                {#if user.name || user.email}
                    <p class="sub">{[user.name, user.email].filter(Boolean).join(" · ")}</p>
                {/if}
            </div>
        </div>
        {#if user.role}<span class="badge {user.role}">{user.role}</span>{/if}
    </div>

    <section class="panel">
        <h2>Role</h2>
        <div class="row">
            <Select options={ROLES} bind:value={roleChoice} label="Role" />
            <button class="btn" disabled={savingRole || roleChoice === currentRole} onclick={saveRole}>
                {savingRole ? "Saving…" : "Save role"}
            </button>
        </div>
        <p class="note" style="margin-top: 0.75rem">
            Banned users see a notice when they open the dashboard and lose access to the API. Their running
            databases are paused. You can't change your own role.
        </p>
        {#if roleMsg}<p class="note" style="color: #8fd694">{roleMsg}</p>{/if}
    </section>

    <section class="panel">
        <h2>Databases ({databases.length})</h2>
        {#if databases.length === 0}
            <p class="note">No databases.</p>
        {:else}
            <div class="grid-cards">
                {#each databases as d (d.id)}
                    <a class="panel db" href={`/dashboard/admin/databases/${d.id}`}>
                        <div class="top">
                            <h2>{d.name}</h2>
                            <span class="badge {d.status}">{d.status}</span>
                        </div>
                        <p>{d.type} · port {d.port}</p>
                        <p class="note">{d.id} · created {fmtDate(d.created_at)}</p>
                    </a>
                {/each}
            </div>
        {/if}
    </section>

    <section class="panel">
        <h2>CDN ({imageCount})</h2>
        {#if images.length === 0}
            <p class="note">No images.</p>
        {:else}
            <div class="gallery">
                {#each images as img (img.id)}
                    {@const vs = variants(img)}
                    <article class="item">
                        {#if vs[0]}
                            <div class="thumb"><img src={vs[0][1].url} alt="" loading="lazy" /></div>
                        {/if}
                        <p class="note">{img.id.slice(0, 8)} · {fmtDate(img.created_at)}</p>
                        <div class="row">
                            {#if vs.at(-1)}
                                <a class="btn ghost sm" href={vs.at(-1)![1].url} target="_blank" rel="noreferrer">
                                    <ExternalLink size={14} /> Open
                                </a>
                            {/if}
                            <button class="btn danger sm" onclick={() => removeImage(img)}>
                                <Trash2 size={14} /> Delete
                            </button>
                        </div>
                    </article>
                {/each}
            </div>

            {#if hasMore}
                <div class="row" style="justify-content: center; margin-top: 1.25rem">
                    <button class="btn ghost" disabled={loadingMore} onclick={loadImages}>
                        {loadingMore ? "Loading…" : "Load more"}
                    </button>
                </div>
            {/if}
        {/if}
    </section>
{/if}

<style>
    .who {
        display: flex;
        align-items: center;
        gap: 1rem;
    }

    .who > img {
        width: 64px;
        height: 64px;
        border-radius: 50%;
        border: 2px solid var(--line);
    }

    .db {
        display: block;
        margin: 0;
        text-decoration: none;
        transition: border-color 0.2s, transform 0.2s;
    }

    .db:hover {
        border-color: var(--accent);
        transform: translateY(-3px);
    }

    .top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
    }

    .top h2 {
        margin: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .db p {
        margin: 0.5rem 0 0;
    }

    .gallery {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
        gap: 1rem;
    }

    .item {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        padding: 0.75rem;
        border: 2px solid var(--line);
        border-radius: 16px;
    }

    .thumb {
        display: grid;
        place-items: center;
        aspect-ratio: 4 / 3;
        border-radius: 12px;
        background: var(--bg);
        overflow: hidden;
    }

    .thumb img {
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
    }

    .item p {
        margin: 0;
    }
</style>