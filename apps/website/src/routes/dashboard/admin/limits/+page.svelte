<script lang="ts">
    import { onMount } from "svelte";
    import LimitRow from "#lib/components/LimitRow.svelte";
    import { api, errMsg } from "../../../../lib/api";

    type RoleLimits = { role: string; databases: number | null; apps: number | null; cdn_bytes: number | null };

    const TITLES: Record<string, { title: string; note: string }> = {
        default: { title: "Standard", note: "Everyone with no role." },
        beta: { title: "Beta", note: "People you make beta testers." },
        admin: { title: "Admin", note: "Admins." },
    };

    let roles = $state<RoleLimits[]>([]);
    let loaded = $state(false);
    let error = $state("");
    let saving = $state("");
    let saved = $state("");

    onMount(async () => {
        try {
            roles = (await api<{ roles: RoleLimits[] }>("/admin/limits")).roles;
        } catch (e) {
            error = errMsg(e);
        } finally {
            loaded = true;
        }
    });

    async function save(r: RoleLimits) {
        saving = r.role;
        saved = "";
        error = "";
        try {
            await api(`/admin/limits/${r.role}`, {
                method: "PATCH",
                json: { databases: r.databases, apps: r.apps, cdn_bytes: r.cdn_bytes },
            });
            saved = r.role;
        } catch (e) {
            error = errMsg(e);
        } finally {
            saving = "";
        }
    }
</script>

<div class="page-head">
    <div>
        <h1>Limits</h1>
        <p class="sub">What each plan can have. Changes apply straight away, and nothing anyone already has is deleted.</p>
    </div>
</div>

{#if error}<div class="alert">{error}</div>{/if}

{#if !loaded}
    <p class="empty">Loading…</p>
{:else}
    {#each roles as r (r.role)}
        <section class="panel">
            <h2>{TITLES[r.role]?.title ?? r.role}</h2>
            <p class="note">{TITLES[r.role]?.note ?? ""}</p>

            <LimitRow label="Databases" kind="count" bind:value={r.databases} />
            <LimitRow label="Apps" kind="count" bind:value={r.apps} />
            <LimitRow label="CDN storage" kind="bytes" bind:value={r.cdn_bytes} />

            <div class="row" style="margin-top: 1rem">
                <button class="btn" disabled={saving === r.role} onclick={() => save(r)}>
                    {saving === r.role ? "Saving…" : "Save"}
                </button>
                {#if saved === r.role}<span class="note" style="color: #8fd694">Saved.</span>{/if}
            </div>
        </section>
    {/each}

    <p class="note">
        Give a person different limits on their own user page. People get the beta plan when you set their role to
        Beta.
    </p>
{/if}
