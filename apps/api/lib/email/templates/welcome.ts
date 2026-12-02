import { env } from "../../env";
import { button, compose, link, para, small, strong, type Built } from "../layout";
import { esc } from "../theme";

const PROVIDERS: Record<string, string> = { github: "GitHub", codeberg: "Codeberg" };

export function welcome(user: { username: string }, data: Record<string, unknown>): Built {
    const dashboard = `${env.FRONTEND_URL}/dashboard`;
    const docs = `${env.FRONTEND_URL}/docs`;
    const discord = `${env.FRONTEND_URL}/discord`;
    const via = PROVIDERS[String(data.provider ?? "")] ?? null;

    const blocks = [
        para(`Hi ${strong(user.username)}, thanks for joining Kiln.<br>Your account is ready.`, 28),
        para(
            `Make a database in a few clicks, deploy an app straight from a GitHub or Codeberg repo, or put files on the CDN. The ${link(docs, "docs")} walk through each one.`,
        ),
        button(dashboard, "Open your dashboard"),
        small(`Stuck, or something feels off? Come say hi on our ${link(discord, "Discord")}.`),
    ];

    const text = [
        `Welcome to Kiln, ${user.username}!`,
        "",
        "Your account is ready.",
        "",
        "Make a database in a few clicks, deploy an app straight from a GitHub or Codeberg repo, or put files on the CDN.",
        "",
        `Open your dashboard: ${dashboard}`,
        `Docs: ${docs}`,
        "",
        `Stuck, or something feels off? Come say hi on Discord: ${discord}`,
    ].join("\n");

    return compose({
        subject: "Welcome to Kiln",
        preheader: "Your account is ready. Come take a look!",
        hero: "welcome",
        blocks,
        text,
        below: `You're getting this one email because you just created a Kiln account${via ? ` with ${esc(via)}` : ""}.`,
    });
}
