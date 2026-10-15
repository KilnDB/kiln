<script lang="ts">
    import { page } from "$app/state";
    import DatabaseManager from "../../../../../lib/components/DatabaseManager.svelte";
</script>

{#key page.params.id}
    <DatabaseManager
        id={page.params.id ?? ""}
        apiBase="/admin/databases"
        routeBase="/dashboard/admin/databases"
        backLabel="All databases"
    />
{/key}