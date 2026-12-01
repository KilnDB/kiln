<script lang="ts">
    import { page } from "$app/state";
    import DatabaseManager from "#lib/components/dashboard/database/DatabaseManager.svelte";
    import MetricsPanel from "#lib/components/dashboard/panels/MetricsPanel.svelte";
</script>

{#key page.params.id}
    <DatabaseManager
        id={page.params.id ?? ""}
        apiBase="/db"
        routeBase="/dashboard/databases"
        backLabel="Databases"
    />
    <MetricsPanel kind="db" id={page.params.id ?? ""} />
{/key}