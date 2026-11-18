<script lang="ts">
    import ClickHouse from "./Clickhouse.svelte";
    import MongoDb from "./Mongo.svelte";
    import MySql from "./MySql.svelte";
    import Postgres from "./Postgres.svelte";
    import Redis from "./Redis.svelte";
    import SQLite from "./SQLite.svelte";

    let { type, size = 24, color }: { type: string; size?: number; color?: string } = $props();
</script>

{#if type === "postgres"}
    <Postgres {size} {color} />
{:else if type === "mysql"}
    <MySql {size} {color} />
{:else if type === "mongo"}
    <MongoDb {size} {color} />
{:else if type === "redis"}
    <Redis {size} {color} />
{:else if type === "clickhouse"}
    <ClickHouse {size} {color} />
{:else if type === "sqlite"}
    <SQLite {size} {color} />
{/if}
