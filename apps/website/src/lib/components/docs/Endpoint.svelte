<script lang="ts">
    import { Check, ChevronDown, Copy, Lock, Play } from "lucide-svelte";
    import { API } from "../../../lib/auth.svelte";
    import { copyText } from "../../../lib/api";
    import type { Operation } from "../../../lib/docs/spec";

    let { op, open, ontoggle }: { op: Operation; open: boolean; ontoggle: () => void } = $props();

    /* svelte-ignore state_referenced_locally */
    let params = $state<Record<string, string>>(
        Object.fromEntries((op.parameters ?? []).map((p) => [p.name, p.example ?? ""])),
    );
    /* svelte-ignore state_referenced_locally */
    let bodyText = $state(
        op.body?.contentType === "application/json"
            ? JSON.stringify(op.body.examples[0]?.value ?? {}, null, 2)
            : "",
    );
    let exampleIdx = $state(0);
    let file = $state<File | null>(null);
    let running = $state(false);
    let copied = $state(false);
    let result = $state<{ status: number; ok: boolean; ms: number; body: string } | null>(null);

    const authLabel = {
        none: "No auth needed",
        session: "Login session only",
        any: "API key or login session",
    } as const;

    function buildUrl() {
        const path = op.path.replace(/\{(\w+)\}/g, (_, n: string) => encodeURIComponent(params[n] ?? ""));
        const qs = new URLSearchParams();
        for (const p of op.parameters ?? []) {
            if (p.in === "query" && params[p.name]) qs.set(p.name, params[p.name]!);
        }
        const q = qs.toString();
        return `${API}${path}${q ? `?${q}` : ""}`;
    }

    function pickExample(i: number) {
        exampleIdx = i;
        bodyText = JSON.stringify(op.body!.examples[i]!.value, null, 2);
    }

    let curl = $derived.by(() => {
        const parts = [`curl${op.method === "get" ? "" : ` -X ${op.method.toUpperCase()}`} "${buildUrl()}"`];
        if (op.auth === "any") parts.push(`-H "Authorization: Bearer kiln_YOUR_KEY"`);
        if (op.auth === "session") parts.push(`-H "Cookie: session=YOUR_SESSION"`);
        if (op.body?.contentType === "application/json") {
            let compact = bodyText;
            try {
                compact = JSON.stringify(JSON.parse(bodyText));
            } catch {}
            parts.push(`-H "Content-Type: application/json"`);
            parts.push(`-d '${compact.replace(/'/g, "'\\''")}'`);
        } else if (op.body) {
            parts.push(`-F "file=@./image.png"`);
        }
        return parts.join(" \\\n  ");
    });

    async function execute() {
        running = true;
        result = null;
        const started = performance.now();
        try {
            const init: RequestInit = { method: op.method.toUpperCase(), credentials: "include" };
            if (op.body?.contentType === "application/json") {
                init.headers = { "Content-Type": "application/json" };
                init.body = bodyText;
            } else if (op.body) {
                if (!file) throw new Error("Choose a file first");
                const fd = new FormData();
                fd.append("file", file);
                init.body = fd;
            }

            const res = await fetch(buildUrl(), init);
            const text = await res.text();
            let pretty = text;
            try {
                pretty = JSON.stringify(JSON.parse(text), null, 2);
            } catch {}
            result = {
                status: res.status,
                ok: res.ok,
                ms: Math.round(performance.now() - started),
                body: pretty || "(empty response)",
            };
        } catch (e) {
            result = {
                status: 0,
                ok: false,
                ms: Math.round(performance.now() - started),
                body: e instanceof Error ? e.message : "Request failed",
            };
        } finally {
            running = false;
        }
    }

    async function copyCurl() {
        if (await copyText(curl)) {
            copied = true;
            setTimeout(() => (copied = false), 1500);
        }
    }
</script>

<article class="ep" class:open id={op.id}>
    <button class="head" onclick={ontoggle} aria-expanded={open}>
        <span class="method {op.method}">{op.method}</span>
        <code class="path">{op.path}</code>
        <span class="summary">{op.summary}</span>
        {#if op.auth !== "none"}<span class="lock" title={authLabel[op.auth]}><Lock size={14} /></span>{/if}
        <span class="chev"><ChevronDown size={18} /></span>
    </button>

    {#if open}
        <div class="body">
            {#if op.description}<p class="desc">{op.description}</p>{/if}
            <p class="auth"><Lock size={13} /> {authLabel[op.auth]}</p>

            {#if op.parameters?.length}
                <h4>Parameters</h4>
                <div class="params">
                    {#each op.parameters as p (p.name)}
                        <div class="param">
                            <div class="meta">
                                <code>{p.name}</code>
                                <span class="note">{p.in}{p.in === "path" ? " · required" : ""}</span>
                                <span class="note">{p.description}</span>
                            </div>
                            {#if !op.noTry}
                                <input bind:value={params[p.name]} placeholder={p.example ?? p.name} spellcheck="false" />
                            {/if}
                        </div>
                    {/each}
                </div>
            {/if}

            {#if op.body}
                <h4>Request body <span class="note">{op.body.contentType}</span></h4>
                {#if op.body.contentType === "application/json"}
                    {#if op.body.examples.length > 1}
                        <div class="chips">
                            {#each op.body.examples as ex, i}
                                <button
                                    class="btn sm"
                                    class:ghost={i !== exampleIdx}
                                    onclick={() => pickExample(i)}
                                >
                                    {ex.name}
                                </button>
                            {/each}
                        </div>
                    {/if}
                    <textarea bind:value={bodyText} spellcheck="false"></textarea>
                {:else}
                    <label class="file">
                        <input
                            type="file"
                            accept="image/*"
                            onchange={(e) => (file = e.currentTarget.files?.[0] ?? null)}
                        />
                        <span class="note">{op.body.description}</span>
                    </label>
                {/if}
            {/if}

            <h4>Responses</h4>
            <div class="responses">
                {#each op.responses as r (r.status)}
                    <div class="resp">
                        <div class="resp-head">
                            <span class="status s{Math.floor(r.status / 100)}">{r.status}</span>
                            <span>{r.description}</span>
                        </div>
                        {#if r.example !== undefined}
                            <pre class="code">{JSON.stringify(r.example, null, 2)}</pre>
                        {/if}
                    </div>
                {/each}
            </div>

            <div class="try">
                {#if !op.noTry}
                    <button class="btn" disabled={running} onclick={execute}>
                        <Play size={16} /> {running ? "Sending…" : "Try it"}
                    </button>
                {/if}
                <button class="btn ghost" onclick={copyCurl}>
                    {#if copied}<Check size={16} /> Copied{:else}<Copy size={16} /> Copy curl{/if}
                </button>
                {#if !op.noTry}
                    <span class="note">Runs on your real account using your login session.</span>
                {/if}
            </div>

            {#if result}
                <div class="result">
                    <div class="resp-head">
                        <span class="status s{result.status ? Math.floor(result.status / 100) : 5}">
                            {result.status || "ERR"}
                        </span>
                        <span class="note">{result.ms} ms</span>
                    </div>
                    <pre class="code">{result.body}</pre>
                </div>
            {/if}
        </div>
    {/if}
</article>

<style>
    .ep {
        margin-bottom: 0.75rem;
        border: 2px solid var(--line);
        border-radius: 18px;
        background: var(--card);
        overflow: hidden;
        scroll-margin-top: 5rem;
        transition: border-color 0.15s;
    }

    .ep:hover,
    .ep.open {
        border-color: rgba(240, 198, 133, 0.45);
    }

    .head {
        display: flex;
        align-items: center;
        gap: 0.85rem;
        width: 100%;
        padding: 0.8rem 1rem;
        border: 0;
        background: transparent;
        color: var(--fg);
        font: inherit;
        text-align: left;
        cursor: pointer;
    }

    .method {
        flex: none;
        min-width: 66px;
        padding: 0.2rem 0.5rem;
        border-radius: 8px;
        text-align: center;
        text-transform: uppercase;
        font-size: 0.78rem;
        font-weight: 700;
        letter-spacing: 0.04em;
    }

    .method.get {
        background: rgba(143, 214, 148, 0.16);
        color: #8fd694;
    }

    .method.post {
        background: rgba(240, 198, 133, 0.18);
        color: var(--accent);
    }

    .method.patch {
        background: rgba(127, 181, 255, 0.16);
        color: #7fb5ff;
    }

    .method.delete {
        background: rgba(255, 138, 128, 0.16);
        color: #ff8a80;
    }

    .path {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 0.95rem;
        overflow-wrap: anywhere;
    }

    .summary {
        flex: 1;
        min-width: 0;
        color: var(--muted);
        font-size: 0.92rem;
    }

    .lock {
        display: grid;
        color: var(--muted);
    }

    .chev {
        display: grid;
        color: var(--muted);
        transition: transform 0.15s;
    }

    .open .chev {
        transform: rotate(180deg);
    }

    .body {
        padding: 0 1.25rem 1.25rem;
        border-top: 1px solid var(--line);
    }

    .desc {
        margin: 1rem 0 0.5rem;
        color: var(--muted);
    }

    .auth {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        margin: 0.25rem 0 0;
        color: var(--accent);
        font-size: 0.88rem;
    }

    h4 {
        margin: 1.4rem 0 0.6rem;
        font-family: var(--font-display);
        font-weight: 400;
        font-size: 1.35rem;
    }

    h4 .note {
        font-family: var(--font-body);
        font-size: 0.8rem;
    }

    .note {
        color: var(--muted);
        font-size: 0.88rem;
    }

    .params {
        display: grid;
        gap: 0.6rem;
    }

    .param {
        display: grid;
        grid-template-columns: 1fr minmax(160px, 260px);
        align-items: center;
        gap: 1rem;
    }

    .meta {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 0.2rem 0.75rem;
    }

    .meta code {
        color: var(--accent);
    }

    .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
        margin-bottom: 0.6rem;
    }

    .file {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;
    }

    .responses {
        display: grid;
        gap: 0.85rem;
    }

    .resp-head {
        display: flex;
        align-items: center;
        gap: 0.6rem;
        margin-bottom: 0.4rem;
        font-size: 0.92rem;
    }

    .status {
        padding: 0.05rem 0.6rem;
        border-radius: 999px;
        border: 1px solid var(--line);
        font-weight: 700;
        font-size: 0.82rem;
    }

    .status.s2 {
        color: #8fd694;
        border-color: rgba(143, 214, 148, 0.4);
    }

    .status.s3 {
        color: #7fb5ff;
        border-color: rgba(127, 181, 255, 0.4);
    }

    .status.s4 {
        color: var(--accent);
        border-color: rgba(240, 198, 133, 0.4);
    }

    .status.s5 {
        color: #ff8a80;
        border-color: rgba(255, 138, 128, 0.4);
    }

    .try {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.75rem;
        margin-top: 1.5rem;
    }

    .result {
        margin-top: 1rem;
    }

    @media (max-width: 640px) {
        .param {
            grid-template-columns: 1fr;
        }

        .summary {
            display: none;
        }
    }
</style>