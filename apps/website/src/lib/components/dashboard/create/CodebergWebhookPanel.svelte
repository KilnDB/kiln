<script lang="ts">
    import { onMount } from "svelte";
    import { Check, Copy, Webhook } from "lucide-svelte";
    import { api, copyText, errMsg } from "#lib/api.ts";

    let { appId }: { appId: string } = $props();

    let info = $state<{ url: string; secret: string; branch: string | null } | null>(null);
    let error = $state("");
    let copied = $state("");

    onMount(async () => {
        try {
            info = await api(`/apps/${appId}/codeberg-webhook`);
        } catch (e) {
            error = errMsg(e);
        }
    });

    async function copy(label: string, text: string) {
        if (await copyText(text)) {
            copied = label;
            setTimeout(() => (copied = ""), 1500);
        }
    }
</script>

<section class="panel">
    <h2><Webhook size={18} /> Deploy on push</h2>
    <p class="note">
        To redeploy whenever you push, add a webhook to the repo on Codeberg once: <strong>Settings → Webhooks → Add
        webhook → Forgejo</strong>, with these values.
    </p>

    {#if error}<div class="alert">{error}</div>{/if}

    {#if info}
        {#each [{ id: "url", label: "Target URL", value: info.url }, { id: "secret", label: "Secret", value: info.secret }] as f (f.id)}
            <div class="field">
                <span>{f.label}</span>
                <div class="row">
                    <pre class="code flex">{f.value}</pre>
                    <button class="btn sm" onclick={() => copy(f.id, f.value)}>
                        {#if copied === f.id}<Check size={15} /> Copied{:else}<Copy size={15} /> Copy{/if}
                    </button>
                </div>
            </div>
        {/each}

        <p class="note">
            HTTP method <code>POST</code>, content type <code>application/json</code>, trigger on <strong>Push events</strong>
            {#if info.branch}for the branch <code>{info.branch}</code>{/if}. The secret belongs to this app only.
        </p>
    {/if}
</section>

<style>
    h2 {
        display: flex;
        align-items: center;
        gap: 0.5rem;
    }

    .flex {
        flex: 1 1 260px;
        overflow-wrap: anywhere;
        white-space: pre-wrap;
    }
</style>
