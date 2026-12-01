<script lang="ts">
    let { role }: { role: string | null | undefined } = $props();

    const ROLES: Record<string, { label: string; tone: string }> = {
        admin: { label: "Admin", tone: "gold" },
        beta: { label: "Beta", tone: "blue" },
        banned: { label: "Banned", tone: "red" },
    };

    let r = $derived(ROLES[role ?? ""] ?? { label: "Member", tone: "green" });
</script>

<span class="role {r.tone}">{r.label}</span>

<style>
    .role {
        display: inline-block;
        padding: 0.1rem 0.85rem;
        border: 1px solid;
        border-radius: 999px;
        font-size: 0.85rem;
        font-weight: 600;
    }

    .green {
        border-color: rgba(46, 160, 67, 0.55);
        background: rgba(46, 160, 67, 0.18);
        color: #2f9e4a;
    }

    .blue {
        border-color: rgba(70, 130, 220, 0.5);
        background: rgba(70, 130, 220, 0.14);
        color: #4c86d8;
    }

    .gold {
        border-color: var(--accent-2);
        background: rgba(240, 198, 133, 0.16);
        color: var(--accent);
    }

    .red {
        border-color: rgba(220, 80, 70, 0.5);
        background: rgba(220, 80, 70, 0.14);
        color: #dc5046;
    }
</style>
