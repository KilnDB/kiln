import { sql } from "../db";
import type { Built } from "./layout";
import { emailEnabled, logEmail, sendMail } from "./send";
import { welcome } from "./templates/welcome";

export type Recipient = { id: string; username: string; email: string | null };

export const TEMPLATES = {
  welcome,
} satisfies Record<
  string,
  (user: Recipient, data: Record<string, unknown>) => Promise<Built> | Built
>;

export type EmailKind = keyof typeof TEMPLATES;

const ONCE = new Set<EmailKind>(["welcome"]);

export const buildTemplate = (
  kind: EmailKind,
  user: Recipient,
  data: Record<string, unknown> = {},
) => Promise.resolve(TEMPLATES[kind](user, data));

export async function sendTemplate(
  kind: EmailKind,
  user: Recipient,
  data: Record<string, unknown> = {},
): Promise<boolean> {
  try {
    if (!emailEnabled()) return false;

    if (!user.email) {
      await logEmail(
        { userId: user.id, kind, to: "(no email)" },
        "skipped",
        null,
        "The account has no email address",
      );
      return false;
    }

    if (ONCE.has(kind)) {
      const [sent] = await sql`
                SELECT 1 FROM email_log WHERE user_id = ${user.id} AND kind = ${kind} AND status = 'sent'
            `;
      if (sent) return false;
    }

    const mail = await buildTemplate(kind, user, data);
    return await sendMail(mail, { userId: user.id, kind, to: user.email });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error(`[email] ${kind} failed:`, message);
    await logEmail(
      { userId: user.id, kind, to: user.email ?? "(no email)" },
      "failed",
      null,
      message,
    );
    return false;
  }
}

export const sendWelcomeEmail = (user: Recipient, provider?: string) =>
  sendTemplate("welcome", user, { provider });
