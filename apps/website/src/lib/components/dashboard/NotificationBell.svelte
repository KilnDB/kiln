<script lang="ts">
    import { onMount } from "svelte";
    import { goto } from "$app/navigation";
    import { Bell, CheckCheck } from "lucide-svelte";
    import ActivityIcon from "#lib/components/dashboard/ActivityIcon.svelte";
    import { api, errMsg, timeAgo, type ActivityEntry } from "#lib/api.js";

    const WIDTH = 380;

    let root = $state<HTMLDivElement>();
    let button = $state<HTMLButtonElement>();
    let open = $state(false);
    let unread = $state(0);
    let items = $state<ActivityEntry[]>([]);
    let loaded = $state(false);
    let error = $state("");
    let top = $state(0);
    let left = $state(8);

    async function refreshCount() {
        try {
            unread = (await api<{ unread: number }>("/notifications/count")).unread;
        } catch {}
    }

    async function loadList() {
        try {
            const r = await api<{ unread: number; notifications: ActivityEntry[] }>("/notifications");
            unread = r.unread;
            items = r.notifications;
            error = "";
        } catch (e) {
            error = errMsg(e);
        } finally {
            loaded = true;
        }
    }

    function place() {
        if (!button) return;
        const r = button.getBoundingClientRect();
        const width = Math.min(WIDTH, window.innerWidth - 16);
        top = r.bottom + 8;
        left = Math.max(8, Math.min(r.right - width, window.innerWidth - width - 8));
    }

    function toggle() {
        open = !open;
        if (open) {
            place();
            void loadList();
        }
    }

    async function pick(n: ActivityEntry) {
        open = false;
        if (!n.read) {
            n.read = true;
            unread = Math.max(0, unread - 1);
            api(`/notifications/${n.id}/read`, { method: "POST" }).catch(() => {});
        }
        if (n.link) await goto(n.link);
    }

    async function readAll() {
        try {
            await api("/notifications/read-all", { method: "POST" });
            for (const n of items) n.read = true;
            unread = 0;
        } catch (e) {
            error = errMsg(e);
        }
    }

    onMount(() => {
        void refreshCount();

        const timer = setInterval(() => {
            if (document.hidden) return;
            if (open) void loadList();
            else void refreshCount();
        }, 30_000);

        const visible = () => {
            if (!document.hidden) void refreshCount();
        };
        document.addEventListener("visibilitychange", visible);

        return () => {
            clearInterval(timer);
            document.removeEventListener("visibilitychange", visible);
        };
    });
</script>

<svelte:window
    onclick={(e) => {
        if (open && root && !root.contains(e.target as Node)) open = false;
    }}
    onkeydown={(e) => {
        if (e.key === "Escape") open = false;
    }}
    onresize={() => open && place()}
/>

<div class="bell" bind:this={root}>
    <button
        class="icon-btn"
        bind:this={button}
        onclick={toggle}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
    >
        <Bell size={20} />
        {#if unread > 0}<span class="count">{unread > 9 ? "9+" : unread}</span>{/if}
    </button>

    {#if open}
        <div class="drop" style="top: {top}px; left: {left}px" role="dialog" aria-label="Notifications">
            <div class="head">
                <strong>Notifications</strong>
                {#if unread > 0}
                    <button class="link" onclick={readAll}><CheckCheck size={14} /> Mark all read</button>
                {/if}
            </div>

            <div class="list">
                {#if error}
                    <p class="empty">{error}</p>
                {:else if !loaded}
                    <p class="empty">Loading…</p>
                {:else if items.length === 0}
                    <p class="empty">Nothing yet. Sign-ins, new databases and app deploys show up here.</p>
                {:else}
                    {#each items as n (n.id)}
                        <button class="item" class:unread={!n.read} onclick={() => pick(n)}>
                            <span class="ico" class:bad={n.kind === "app.failed"}><ActivityIcon kind={n.kind} size={16} /></span>
                            <span class="text">
                                <span class="msg">{n.message}</span>
                                {#if n.extra}<span class="extra">{n.extra}</span>{/if}
                                <span class="when">{timeAgo(n.created_at)}</span>
                            </span>
                            {#if !n.read}<span class="dot" aria-hidden="true"></span>{/if}
                        </button>
                    {/each}
                {/if}
            </div>

            <a class="foot" href="/dashboard/activity" onclick={() => (open = false)}>See all activity</a>
        </div>
    {/if}
</div>

<style>
    .bell {
        display: inline-block;
    }

    .icon-btn {
        position: relative;
        display: grid;
        place-items: center;
        width: 40px;
        height: 40px;
        border: 2px solid var(--line);
        border-radius: 50%;
        background: transparent;
        color: var(--fg);
        cursor: pointer;
    }

    .icon-btn:hover {
        border-color: var(--accent-2);
    }

    .count {
        position: absolute;
        top: -6px;
        right: -6px;
        min-width: 20px;
        height: 20px;
        padding: 0 5px;
        border-radius: 999px;
        background: var(--accent);
        color: var(--bg);
        font-size: 0.72rem;
        font-weight: 700;
        line-height: 20px;
        text-align: center;
    }

    .drop {
        position: fixed;
        z-index: 60;
        width: min(380px, calc(100vw - 16px));
        border: 2px solid var(--line);
        border-radius: 18px;
        background: var(--card);
        box-shadow: 0 18px 50px rgba(0, 0, 0, 0.5);
        overflow: hidden;
    }

    .head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0.75rem 1rem;
        border-bottom: 1px solid var(--line);
    }

    .link {
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;
        border: 0;
        background: none;
        color: var(--accent);
        font-size: 0.85rem;
        cursor: pointer;
    }

    .list {
        max-height: min(420px, 60vh);
        overflow-y: auto;
    }

    .empty {
        margin: 0;
        padding: 1.5rem 1rem;
        color: var(--muted);
        text-align: center;
    }

    .item {
        display: flex;
        align-items: flex-start;
        gap: 0.75rem;
        width: 100%;
        padding: 0.75rem 1rem;
        border: 0;
        border-bottom: 1px solid var(--line);
        background: transparent;
        color: var(--muted);
        text-align: left;
        cursor: pointer;
    }

    .item:hover {
        background: rgba(255, 255, 255, 0.04);
    }

    .item.unread {
        color: var(--fg);
        background: rgba(255, 255, 255, 0.03);
    }

    .ico {
        display: grid;
        flex: none;
        place-items: center;
        width: 32px;
        height: 32px;
        border: 2px solid var(--line);
        border-radius: 50%;
        color: var(--accent);
    }

    .ico.bad {
        border-color: #ff8a80;
        color: #ff8a80;
    }

    .text {
        display: grid;
        flex: 1;
        gap: 0.15rem;
        min-width: 0;
    }

    .msg {
        font-weight: 600;
    }

    .extra {
        overflow: hidden;
        font-size: 0.85rem;
        color: var(--muted);
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .when {
        font-size: 0.78rem;
        color: var(--muted);
    }

    .dot {
        flex: none;
        width: 9px;
        height: 9px;
        margin-top: 0.4rem;
        border-radius: 50%;
        background: var(--accent);
    }

    .foot {
        display: block;
        padding: 0.7rem 1rem;
        color: var(--accent);
        text-align: center;
        text-decoration: none;
    }
</style>
