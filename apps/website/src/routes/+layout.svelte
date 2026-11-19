<script lang="ts">
    import LoginModal from "#lib/components/auth/LoginModal.svelte";
    import "../app.css";

    let { children } = $props();
</script>

{@render children()}

<LoginModal />