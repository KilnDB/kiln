<script lang="ts">
    import { icons, type IconName } from "#lib/icons.ts";

    let { name, size = 18 }: { name: IconName; size?: number } = $props();

    const Icon = $derived(icons[name]);
</script>

<Icon {size} />
