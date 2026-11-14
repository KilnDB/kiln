<script lang="ts">
    import Railway from "./Railway.svelte";
    import Render from "./Render.svelte";
    import Supabase from "./Supabase.svelte";

    let { name, size = 24, color }: { name: string; size?: number; color?: string } = $props();
</script>

{#if name === "supabase"}
    <Supabase {size} {color} />
{:else if name === "railway"}
    <Railway {size} {color} />
{:else if name === "render"}
    <Render {size} {color} />
{/if}
