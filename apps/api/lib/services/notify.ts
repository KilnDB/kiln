import { sendEmbed, type Color, type Field } from "./discord";
import { logActivity } from "./activity";

export type Actor = { username: string; admin?: boolean };

type Kind =
    | "created"
    | "deleted"
    | "edited"
    | "started"
    | "paused"
    | "restarted"
    | "invite_created"
    | "member_joined"
    | "member_promoted"
    | "member_removed"
    | "member_left";

const KINDS: Record<Kind, { title: string; color: Color }> = {
    created: { title: "Database created", color: "green" },
    deleted: { title: "Database deleted", color: "red" },
    edited: { title: "Database updated", color: "yellow" },
    started: { title: "Database started", color: "green" },
    paused: { title: "Database paused", color: "yellow" },
    restarted: { title: "Database restarted", color: "blue" },
    invite_created: { title: "Invite link created", color: "blue" },
    member_joined: { title: "Someone joined this database", color: "blue" },
    member_promoted: { title: "Member promoted to manager", color: "blue" },
    member_removed: { title: "Member removed", color: "blue" },
    member_left: { title: "Member left this database", color: "blue" },
};

const by = (actor: Actor) => `@${actor.username}${actor.admin ? " (admin)" : ""}`;

export function announceDb(
    kind: Kind,
    db: { id: string; name: string; type: string; user_id?: string; webhook_url?: string | null },
    actor?: Actor,
    extra: Field[] = [],
) {
    if (db.user_id) {
        logActivity({
            userId: db.user_id,
            kind: `db.${kind}`,
            target: { type: "database", id: db.id, name: db.name },
            actor: actor?.username ?? null,
            detail: {
                ...(actor?.admin ? { admin: true } : {}),
                ...(extra.length ? { changes: extra.map((f) => ({ name: f.name, value: f.value.replace(/`/g, "") })) } : {}),
            },
            notify: kind === "created",
        });
    }

    if (!db.webhook_url) return;

    const fields: Field[] = [
        { name: "Database", value: `\`${db.name}\` (\`${db.id}\`)`, inline: true },
        { name: "Type", value: db.type, inline: true },
        ...extra,
    ];
    if (actor) fields.push({ name: "By", value: by(actor), inline: true });

    sendEmbed(db.webhook_url, { ...KINDS[kind], fields });
}