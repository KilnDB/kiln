<script lang="ts">
    let {
        onmore,
        loading = false,
        done = false,
    }: { onmore: () => void; loading?: boolean; done?: boolean } = $props();

    let el = $state<HTMLElement>();

    $effect(() => {
        if (!el || done || loading) return;

        const seen = new IntersectionObserver(
            (entries) => {
                if (entries.some((e) => e.isIntersecting)) onmore();
            },
            { rootMargin: "300px" },
        );
        seen.observe(el);

        return () => seen.disconnect();
    });
</script>

{#if !done}
    <div bind:this={el} class="sentinel">{loading ? "Loading…" : ""}</div>
{/if}

<style>
    .sentinel {
        min-height: 40px;
        padding: 1rem 0;
        color: var(--muted);
        text-align: center;
    }
</style>
