<svelte:head>
    <title>kiln</title>
</svelte:head>

<main>
    <h1>kiln</h1>
</main>

<style>
    main {
        min-height: 100vh;
        display: grid;
        place-items: center;
    }

    h1 {
        margin: 0;
        font-family: "Estie Bestie", "Comic Sans MS", cursive;
        font-weight: 400;
        font-size: clamp(5rem, 22vw, 16rem);
        letter-spacing: 0.02em;
        color: var(--fg);
        transform: rotate(-3deg);
        user-select: none;
    }
</style>
