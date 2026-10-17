<script lang="ts">
    import { page } from "$app/state";
    import Studio from "../../../../lib/studio/Studio.svelte";
</script>

{#key page.params.id}
    <Studio
        id={page.params.id ?? ""}
        apiBase="/admin/databases"
        backHref={`/dashboard/admin/databases/${page.params.id}`}
    />
{/key}