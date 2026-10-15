<script lang="ts">
    import { onMount, tick } from "svelte";
    import { Search } from "lucide-svelte";
    import { API, auth, loadUser } from "../../lib/auth.svelte";
    import { operations, tags } from "../../lib/docs/spec";
    import Endpoint from "../../lib/components/docs/Endpoint.svelte";
    import "#lib/dashboard.css";

    let query = $state("");
    let openIds = $state<Record<string, boolean>>({});

    let filtered = $derived(
        operations.filter((o) =>
            `${o.method} ${o.path} ${o.summary} ${o.tag}`.toLowerCase().includes(query.trim().toLowerCase()),
        ),
    );

    let groups = $derived(
        tags
            .map((t) => ({ ...t, ops: filtered.filter((o) => o.tag === t.name) }))
            .filter((g) => g.ops.length),
    );

    onMount(async () => {
        loadUser();

        const id = location.hash.slice(1);
        if (id && operations.some((o) => o.id === id)) {
            openIds[id] = true;
            await tick();
            document.getElementById(id)?.scrollIntoView();
        }
    });
</script>

<svelte:head>
    <title>API docs · kiln</title>
</svelte:head>

<div class="dash docs">
    <header class="top">
        <a class="brand" href="/">kiln</a>
        <nav>
            <a href="/docs/openapi.json">openapi.json</a>
            <a href="/">Home</a>
            {#if auth.user}<a href="/dashboard">Dashboard</a>{/if}
        </nav>
    </header>

    <div class="layout">
        <aside>
            <label class="search">
                <Search size={16} />
                <input placeholder="Search endpoints" bind:value={query} />
            </label>

            {#each groups as g (g.name)}
                <div class="group">
                    <h3>{g.name}</h3>
                    {#each g.ops as o (o.id)}
                        <a href={`#${o.id}`} onclick={() => (openIds[o.id] = true)}>
                            <span class="m {o.method}">{o.method}</span>
                            <span class="p">{o.path}</span>
                        </a>
                    {/each}
                </div>
            {/each}
        </aside>

        <main>
            <div class="page-head">
                <div>
                    <h1>API docs</h1>
                    <p class="sub">Everything you can do with Kiln, from scripts or the dashboard.</p>
                </div>
            </div>

            <section class="panel">
                <h2>Getting started</h2>
                <p>Base URL</p>
                <pre class="code">{API}</pre>

                <p style="margin-top: 1rem">
                    Authenticate with an API key from your <a href="/dashboard/api-key">dashboard</a>, sent as a
                    bearer token:
                </p>
                <pre class="code">curl {API}/db \
  -H "Authorization: Bearer kiln_YOUR_KEY"</pre>

                <p style="margin-top: 1rem">
                    Endpoints marked <strong>login session only</strong> (account and API key management) can't
                    be used with a key. Errors look like <code>{`{ "error": "Not found" }`}</code>, sometimes with
                    a <code>detail</code> field.
                </p>
                <p class="note">
                    "Try it" uses your login session, so log in first. It runs against your real account.
                </p>
            </section>

            {#each groups as g (g.name)}
                <section class="group-section">
                    <h2>{g.name}</h2>
                    <p class="sub">{g.description}</p>
                    {#each g.ops as o (o.id)}
                        <Endpoint
                            op={o}
                            open={!!openIds[o.id]}
                            ontoggle={() => (openIds[o.id] = !openIds[o.id])}
                        />
                    {/each}
                </section>
            {/each}

            {#if groups.length === 0}
                <p class="empty">No endpoints match "{query}".</p>
            {/if}
        </main>
    </div>
</div>

<style>
    .docs {
        min-height: 100vh;
    }

    .top {
        position: sticky;
        top: 0;
        z-index: 10;
        display: flex;
        align-items: center;
        gap: 0.9rem;
        padding: 0.9rem 1.5rem;
        background: rgba(26, 26, 26, 0.85);
        backdrop-filter: blur(10px);
        border-bottom: 1px solid var(--line);
    }

    .brand {
        font-family: var(--font-display);
        font-size: 2rem;
        line-height: 1;
        text-decoration: none;
    }

    .top nav {
        display: flex;
        gap: 1.5rem;
        margin-left: auto;
    }

    .top nav a {
        color: var(--muted);
        font-weight: 500;
        text-decoration: none;
        transition: color 0.15s;
    }

    .top nav a:hover {
        color: var(--fg);
    }

    .layout {
        display: grid;
        grid-template-columns: 280px 1fr;
        max-width: 1280px;
        margin: 0 auto;
    }

    aside {
        position: sticky;
        top: 4.2rem;
        align-self: start;
        max-height: calc(100vh - 4.2rem);
        overflow-y: auto;
        padding: 1.5rem 1rem 2rem 1.5rem;
    }

    .search {
        position: relative;
        display: block;
        margin-bottom: 1.25rem;
    }

    .search :global(svg) {
        position: absolute;
        top: 50%;
        left: 0.8rem;
        transform: translateY(-50%);
        color: var(--muted);
    }

    .search input {
        padding-left: 2.3rem;
    }

    .group {
        margin-bottom: 1.25rem;
    }

    .group h3 {
        margin: 0 0 0.4rem;
        font-family: var(--font-display);
        font-weight: 400;
        font-size: 1.3rem;
        color: var(--accent);
    }

    .group a {
        display: flex;
        align-items: center;
        gap: 0.55rem;
        padding: 0.3rem 0.5rem;
        border-radius: 10px;
        color: var(--muted);
        font-size: 0.88rem;
        text-decoration: none;
        transition: color 0.15s, background 0.15s;
    }

    .group a:hover {
        color: var(--fg);
        background: var(--card);
    }

    .m {
        flex: none;
        min-width: 42px;
        font-size: 0.68rem;
        font-weight: 700;
        text-transform: uppercase;
    }

    .m.get {
        color: #8fd694;
    }

    .m.post {
        color: var(--accent);
    }

    .m.patch {
        color: #7fb5ff;
    }

    .m.delete {
        color: #ff8a80;
    }

    .p {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }

    main {
        min-width: 0;
        padding: 2.5rem clamp(1.25rem, 4vw, 3rem) 5rem 1rem;
    }

    .group-section {
        margin-top: 2.5rem;
    }

    .group-section h2 {
        font-size: clamp(2rem, 5vw, 2.8rem);
        line-height: 1;
    }

    .group-section .sub {
        margin: 0.4rem 0 1.25rem;
    }

    main :global(a) {
        color: var(--accent);
    }

    @media (max-width: 900px) {
        .layout {
            grid-template-columns: 1fr;
        }

        aside {
            display: none;
        }

        main {
            padding-left: 1.25rem;
        }
    }
</style>