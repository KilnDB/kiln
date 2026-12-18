<script lang="ts">
    import { page } from "$app/state";
    import LivePlayer from "#lib/components/player/LivePlayer.svelte";

    const on = (name: string) =>
        !["0", "false", "no", "off"].includes((page.url.searchParams.get(name) ?? "").toLowerCase());
</script>

<svelte:head>
    <title>Live on Kiln</title>
    <meta name="robots" content="noindex" />
</svelte:head>

<div class="frame">
    <LivePlayer
        id={page.params.id ?? ""}
        autoplay={on("autoplay")}
        muted={on("muted")}
        controls={on("controls")}
    />
</div>

<style>
    :global(html),
    :global(body) {
        height: 100%;
        margin: 0;
        overflow: hidden;
        background: #000;
    }

    .frame {
        position: fixed;
        inset: 0;
    }
</style>
