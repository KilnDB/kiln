<script lang="ts">
    import { LogOut, Menu, Settings } from "lucide-svelte";
    import { auth, logout } from "#lib/auth.svelte.ts";

    let open = $state(false);
    let root = $state<HTMLElement>();

    const ROLES: Record<string, { label: string; tone: string }> = {
        admin: { label: "Admin", tone: "gold" },
        beta: { label: "Beta", tone: "blue" },
        banned: { label: "Banned", tone: "red" },
    };

    let role = $derived(ROLES[auth.user?.role ?? ""] ?? { label: "Member", tone: "green" });
    let initial = $derived((auth.user?.login ?? "?").slice(0, 1).toUpperCase());

    async function signOut() {
        open = false;
        await logout();
    }
</script>

<svelte:window
    onkeydown={(e) => {
        if (e.key === "Escape") open = false;
    }}
    onclick={(e) => {
        if (open && root && !root.contains(e.target as Node)) open = false;
    }}
/>

{#snippet avatar(size: number)}
    {#if auth.user?.avatar_url}
        <img class="av" src={auth.user.avatar_url} alt="" width={size} height={size} />
    {:else}
        <span class="av ph" style="width: {size}px; height: {size}px">{initial}</span>
    {/if}
{/snippet}

{#if auth.user}
    <div class="menu" class:open bind:this={root}>
        <!-- <button
            class="toggle"
            type="button"
            aria-label="Account menu"
            aria-haspopup="menu"
            aria-expanded={open}
            onclick={() => (open = !open)}
        >
            <Menu size={20} />
        </button> -->

        <a class="pill" href="/dashboard">
            <span class="name">{auth.user.login}</span>
            {@render avatar(34)}
        </a>

        <div class="drop" role="menu">
            <div class="card">
                <a class="profile" href="/dashboard" role="menuitem">
                    {@render avatar(52)}
                    <span class="who">
                        <strong>{auth.user.login}</strong>
                        <span class="role {role.tone}">{role.label}</span>
                    </span>
                </a>

                <div class="line"></div>

                <a class="item" href="/settings/account" role="menuitem">
                    <Settings size={18} /> Settings
                </a>

                <button class="item" type="button" role="menuitem" onclick={signOut}>
                    <LogOut size={18} /> Logout
                </button>
            </div>
        </div>
    </div>
{/if}

<style>
    .menu {
        position: relative;
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
    }

    .toggle {
        display: grid;
        place-items: center;
        width: 40px;
        height: 40px;
        border: 0;
        border-radius: 12px;
        background: transparent;
        color: var(--fg);
        cursor: pointer;
        transition: background 0.2s;
    }

    .toggle:hover,
    .open .toggle {
        background: var(--hover-2);
    }

    .pill {
        display: inline-flex;
        align-items: center;
        gap: 0.65rem;
        padding: 0.3rem 0.4rem 0.3rem 0.95rem;
        border-radius: 14px;
        background: var(--hover);
        color: var(--fg);
        text-decoration: none;
        transition: background 0.2s;
    }

    .pill:hover,
    .menu:hover .pill,
    .open .pill {
        background: var(--hover-2);
    }

    .name {
        max-width: 9rem;
        overflow: hidden;
        font-weight: 700;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .av {
        flex: none;
        border-radius: 50%;
        object-fit: cover;
    }

    .av.ph {
        display: inline-grid;
        place-items: center;
        background: var(--accent);
        color: var(--ink);
        font-weight: 700;
    }

    .drop {
        position: absolute;
        top: 100%;
        right: 0;
        z-index: 50;
        width: 270px;
        padding-top: 0.6rem;
        opacity: 0;
        visibility: hidden;
        transform: translateY(-6px);
        transition: opacity 0.18s, transform 0.18s, visibility 0.18s;
    }

    .menu:hover .drop,
    .menu:focus-within .drop,
    .menu.open .drop {
        opacity: 1;
        visibility: visible;
        transform: none;
    }

    .card {
        padding: 0.5rem;
        border: 1px solid var(--line);
        border-radius: 18px;
        background: var(--surface);
        box-shadow: 0 18px 50px var(--shadow);
    }

    .profile {
        display: flex;
        align-items: center;
        gap: 0.9rem;
        padding: 0.75rem;
        border-radius: 12px;
        color: var(--fg);
        text-decoration: none;
        transition: background 0.2s;
    }

    .profile:hover {
        background: var(--hover);
    }

    .who {
        display: grid;
        gap: 0.35rem;
        min-width: 0;
        justify-items: start;
    }

    .who strong {
        max-width: 11rem;
        overflow: hidden;
        font-size: 1.25rem;
        line-height: 1.1;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .role {
        padding: 0.1rem 0.8rem;
        border: 1px solid;
        border-radius: 999px;
        font-size: 0.85rem;
        font-weight: 600;
    }

    .role.green {
        border-color: rgba(46, 160, 67, 0.55);
        background: rgba(46, 160, 67, 0.18);
        color: #5fd37b;
    }

    .role.blue {
        border-color: rgba(127, 181, 255, 0.5);
        background: rgba(127, 181, 255, 0.14);
        color: #7fb5ff;
    }

    .role.gold {
        border-color: rgba(240, 198, 133, 0.55);
        background: rgba(240, 198, 133, 0.14);
        color: var(--accent);
    }

    .role.red {
        border-color: rgba(255, 138, 128, 0.5);
        background: rgba(255, 138, 128, 0.14);
        color: #ff8a80;
    }

    .line {
        height: 1px;
        margin: 0.3rem 0.4rem;
        background: var(--line);
    }

    .item {
        display: flex;
        align-items: center;
        gap: 0.8rem;
        width: 100%;
        padding: 0.7rem 0.75rem;
        border: 0;
        border-radius: 12px;
        background: transparent;
        color: var(--fg);
        font: inherit;
        font-weight: 500;
        text-align: left;
        cursor: pointer;
        transition: background 0.2s;
    }

    .item:hover {
        background: var(--hover);
    }

    a.item {
        text-decoration: none;
    }

    @media (max-width: 520px) {
        .name {
            display: none;
        }

        .pill {
            padding: 0.3rem;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .drop {
            transition: none;
        }
    }
</style>
