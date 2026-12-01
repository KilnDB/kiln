<script lang="ts">
    import { Activity, Database, FileUp, LogIn, Rocket, TriangleAlert } from "lucide-svelte";

    let { kind, size = 18 }: { kind: string; size?: number } = $props();
</script>

{#if kind === "login"}
    <LogIn {size} />
{:else if kind === "app.failed"}
    <TriangleAlert {size} />
{:else if kind.startsWith("app.")}
    <Rocket {size} />
{:else if kind.startsWith("db.")}
    <Database {size} />
{:else if kind.startsWith("upload.")}
    <FileUp {size} />
{:else}
    <Activity {size} />
{/if}
