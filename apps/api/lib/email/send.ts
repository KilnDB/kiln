import { Resend } from "resend";
import { sql } from "../db";
import { env } from "../env";
import type { Built } from "./layout";

let client: Resend | null = null;
const resend = () => (client ??= new Resend(env.RESEND_API_KEY));

export const emailEnabled = () => !!env.RESEND_API_KEY;

export type Meta = { userId: string | null; kind: string; to: string };

export async function logEmail(
    meta: Meta,
    status: "sent" | "failed" | "skipped",
    providerId: string | null = null,
    error: string | null = null,
) {
    try {
        await sql`
            INSERT INTO email_log (user_id, kind, recipient, status, provider_id, error)
            VALUES (${meta.userId}, ${meta.kind}, ${meta.to}, ${status}, ${providerId}, ${error?.slice(0, 500) ?? null})
        `;
    } catch (e) {
        console.error("[email] couldn't write the email log:", e instanceof Error ? e.message : e);
    }
}

async function deliver(mail: Built, meta: Meta): Promise<boolean> {
    const to = !env.isProd && env.EMAIL_DEV_TO ? env.EMAIL_DEV_TO : meta.to;

    let lastError = "";
    for (let attempt = 1; attempt <= 3; attempt++) {
        try {
            const { data, error } = await resend().emails.send({
                from: env.EMAIL_FROM,
                to,
                subject: mail.subject,
                html: mail.html,
                text: mail.text,
                ...(env.EMAIL_REPLY_TO ? { replyTo: env.EMAIL_REPLY_TO } : {}),
            });

            if (!error) {
                await logEmail(meta, "sent", data?.id ?? null);
                return true;
            }

            lastError = `${error.name}: ${error.message}`;
            const status = String((error as { statusCode?: unknown }).statusCode ?? "");
            const retry = error.name === "rate_limit_exceeded" || status === "429" || status.startsWith("5");
            if (!retry) break;
        } catch (e) {
            lastError = e instanceof Error ? e.message : String(e);
        }
        await Bun.sleep(1500 * attempt);
    }

    console.error(`[email] ${meta.kind} to ${meta.to} failed: ${lastError}`);
    await logEmail(meta, "failed", null, lastError);
    return false;
}

let chain: Promise<unknown> = Promise.resolve();

export function sendMail(mail: Built, meta: Meta): Promise<boolean> {
    const run = chain.then(() => deliver(mail, meta));
    chain = run.catch(() => {}).then(() => Bun.sleep(600));
    return run;
}
