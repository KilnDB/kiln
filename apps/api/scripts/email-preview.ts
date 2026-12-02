/// <reference types="bun" />
/**
 *   bun run scripts/email-preview.ts welcome
 *   bun run scripts/email-preview.ts welcome you@example.com
 */
import { mkdir } from "node:fs/promises";
import { TEMPLATES, buildTemplate, type EmailKind } from "../lib/email";
import { renderHero } from "../lib/email/hero";
import { renderIcon } from "../lib/email/icons";
import { emailEnabled, sendMail } from "../lib/email/send";

const [kind, to] = process.argv.slice(2) as [EmailKind | undefined, string | undefined];

if (!kind || !(kind in TEMPLATES)) {
    console.error(`Pick one of: ${Object.keys(TEMPLATES).join(", ")}`);
    process.exit(1);
}

const user = { id: "0", username: "ItsBr0dyy", email: to ?? "preview@example.com" };
const mail = await buildTemplate(kind, user, { provider: "github" });

if (!to) {
    await mkdir("email-preview", { recursive: true });

    let html = mail.html;
    if (mail.hero) {
        const hero = renderHero(mail.hero.id);
        if (hero) {
            await Bun.write("email-preview/hero.png", hero);
            html = html.replaceAll(mail.hero.url, "hero.png");
        }
    }

    const arrow = renderIcon("arrow-right");
    if (arrow) {
        await Bun.write("email-preview/arrow-right.png", arrow);
        html = html.replace(/src="[^"]*\/email\/icon\/arrow-right\.png[^"]*"/g, 'src="arrow-right.png"');
    }

    await Bun.write(`email-preview/${kind}.html`, html);
    console.log(`Wrote email-preview/${kind}.html, open it in a browser.`);
    process.exit(0);
}

if (!emailEnabled()) {
    console.error("RESEND_API_KEY isn't set in apps/api/.env");
    process.exit(1);
}

const ok = await sendMail(mail, { userId: null, kind: `test:${kind}`, to });
console.log(ok ? `Sent a test ${kind} email to ${to}` : "It failed, see the error above");
process.exit(ok ? 0 : 1);
