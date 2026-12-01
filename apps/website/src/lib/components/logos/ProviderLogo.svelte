<script lang="ts">
    import Codeberg from "./Codeberg.svelte";
    import GitHub from "./GitHub.svelte";
    import Google from "./Google.svelte";

    let { id, size = 20 }: { id: string; size?: number } = $props();
</script>

{#if id === "github"}
    <GitHub {size} />
{:else if id === "google"}
    <Google {size} />
{:else if id === "codeberg"}
    <Codeberg {size} />
{/if}
