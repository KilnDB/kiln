<script lang="ts">
    import { onMount } from "svelte";
    import { api, errMsg } from "#lib/api.ts";
    import LimitRow from "#lib/components/LimitRow.svelte";
    import PageHead from "#lib/components/admin/PageHead.svelte";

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

<PageHead title="Limits" subtitle="What each plan can have. Changes apply straight away, and nothing anyone already has is deleted." />

{#if error}<div class="alert">{error}</div>{/if}

{#if !loaded}
    <p class="muted">Loading…</p>
{:else}
    <div class="grid">
        {#each roles as r (r.role)}
            <section class="card">
                <h2>{TITLES[r.role]?.title ?? r.role}</h2>
                <p class="note">{TITLES[r.role]?.note ?? ""}</p>

                <LimitRow label="Databases" kind="count" bind:value={r.databases} />
                <LimitRow label="Apps" kind="count" bind:value={r.apps} />
                <LimitRow label="CDN storage" kind="bytes" bind:value={r.cdn_bytes} />

                <div class="row" style="margin-top: 1rem">
                    <button class="btn" disabled={saving === r.role} onclick={() => save(r)}>
                        {saving === r.role ? "Saving…" : "Save"}
                    </button>
                    {#if saved === r.role}<span class="note ok">Saved.</span>{/if}
                </div>
            </section>
        {/each}
    </div>

    <p class="note" style="margin-top: 1.25rem">
        Give one person different limits on their own page. People get the beta plan when you set their role to Beta.
    </p>
{/if}

<style>
    .grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
        gap: 1rem;
    }

    h2 {
        margin: 0;
        font-family: var(--font-display);
        font-size: 1.9rem;
        font-weight: 400;
    }

    .ok {
        color: #2f9e4a;
    }
</style>
