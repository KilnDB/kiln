
<script lang="ts">
    import type { Snippet } from "svelte";
    import { ArrowLeft } from "lucide-svelte";
    import StepDots from "./StepDots.svelte";

    let {
        title,
        subtitle = "",
        backHref,
        backLabel,
        steps,
        current,
        children,
    }: {
        title: string;
        subtitle?: string;
        backHref: string;
        backLabel: string;
        steps: string[];
        current: number;
        children: Snippet;
    } = $props();
</script>

<div class="wizard">
    <a class="back" href={backHref}><ArrowLeft size={16} /> {backLabel}</a>

    <header>
        <h1>{title}</h1>
        {#if subtitle}<p class="sub">{subtitle}</p>{/if}
        <StepDots {steps} {current} />
    </header>

    {@render children()}
</div>

<style>
    .wizard {
        max-width: 860px;
        margin: 0 auto;
    }

    .back {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        margin-bottom: 1.25rem;
        color: var(--muted);
        text-decoration: none;
    }

    .back:hover {
        color: var(--fg);
    }

    header {
        margin-bottom: 2rem;
    }

    h1 {
        margin: 0 0 0.4rem;
        font-family: var(--font-display);
        font-weight: 400;
        font-size: clamp(2.4rem, 6vw, 3.4rem);
        line-height: 1;
    }

    .sub {
        margin: 0 0 1.5rem;
        color: var(--muted);
    }
</style>
