<script lang="ts">
    import { page } from "$app/state";
    import DatabaseManager from "#lib/components/dashboard/database/DatabaseManager.svelte";
</script>

{#key page.params.id}
    <DatabaseManager
        id={page.params.id ?? ""}
        apiBase="/admin/databases"
        routeBase="/dashboard/admin/databases"
        backLabel="All databases"
    />
{/key}