<script lang="ts">
    import { onMount } from "svelte";
    import { auth } from "../../lib/auth.svelte";
    import { api, type ApiKeyInfo, type CdnImage, type Db } from "#lib/api.js";
    import UsageMeters from "#lib/components/dashboard/panels/UsageMeters.svelte";

    let dbs = $state<Db[] | null>(null);
    let imageCount = $state<string | null>(null);
    let key = $state<ApiKeyInfo | null | undefined>(undefined);

    let running = $derived(dbs?.filter((d) => d.status === "running").length ?? 0);

    onMount(async () => {
        const [d, i, k] = await Promise.allSettled([
            api<{ databases: Db[] }>("/db"),
            api<{ images: CdnImage[]; hasMore: boolean }>("/images?limit=100"),
            api<{ apiKey: ApiKeyInfo | null }>("/auth/api-key"),
        ]);
        if (d.status === "fulfilled") dbs = d.value.databases;
        if (i.status === "fulfilled") {
            imageCount = `${i.value.images.length}${i.value.hasMore ? "+" : ""}`;
        }
        if (k.status === "fulfilled") key = k.value.apiKey;
    });
</script>

<div class="page-head">
    <div>
        <h1>Hey {auth.user?.login}</h1>
        <p class="sub">Everything you're running on Kiln.</p>
    </div>
</div>

<div class="grid-cards">
    <a class="panel stat" href="/dashboard/databases">
        <h2>Databases</h2>
        <strong>{dbs ? dbs.length : "…"}</strong>
        <p>{dbs ? `${running} running` : "loading"}</p>
    </a>

    <a class="panel stat" href="/dashboard/cdn">
        <h2>CDN</h2>
        <strong>{imageCount ?? "…"}</strong>
        <p>images</p>
    </a>

    <a class="panel stat" href="/dashboard/api-key">
        <h2>API key</h2>
        <strong>{key === undefined ? "…" : key ? "active" : "none"}</strong>
        <p>{key ? key.prefix + "…" : "create one to use the API from scripts"}</p>
    </a>
</div>

<div style="margin-top: 1.25rem"><UsageMeters /></div>

<style>
    .stat {
        display: block;
        margin: 0;
        text-decoration: none;
        transition: border-color 0.2s, transform 0.2s;
    }

    .stat:hover {
        border-color: var(--accent);
        /* transform: translateY(-3px); */
    }

    .stat h2 {
        margin-bottom: 0.4rem;
    }

    .stat strong {
        display: block;
        font-family: var(--font-display);
        font-size: 3.2rem;
        font-weight: 400;
        line-height: 1;
        color: var(--accent);
    }

    .stat p {
        margin: 0.5rem 0 0;
    }
</style>