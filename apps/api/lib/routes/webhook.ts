import { sql } from "../db";
import type { Handler } from "../http";
import { err } from "../services/dbops";
import { withAccess } from "../services/access";
import { parseWebhook, previewWebhook, testWebhook } from "../services/discord";

export const webhookRoutes: Record<string, Handler> = {
    "GET /db/:id/webhook": withAccess("owner", false, (row) =>
        Response.json({ webhook: row.webhook_url ? { preview: previewWebhook(row.webhook_url) } : null }),
    ),

    "POST /db/:id/webhook": withAccess("owner", true, async (row, req) => {
        const body = (await req.json().catch(() => null)) as { url?: unknown } | null;
        const hook = parseWebhook(body?.url);
        if (!hook) {
            return err("That doesn't look like a Discord webhook URL (https://discord.com/api/webhooks/…)", 400);
        }

        const test = await testWebhook(hook.url, row.name);
        if (!test.ok) {
            return err(
                test.status === 404 || test.status === 401
                    ? "Discord says that webhook doesn't exist, was it deleted?"
                    : "Couldn't send to that webhook, try again in a moment",
                400,
            );
        }

        await sql`UPDATE databases SET webhook_url = ${hook.url} WHERE id = ${row.id}`;
        return Response.json({ webhook: { preview: previewWebhook(hook.url) } });
    }),

    "POST /db/:id/webhook/test": withAccess("owner", true, async (row) => {
        if (!row.webhook_url) return err("No webhook set", 400);

        const test = await testWebhook(row.webhook_url, row.name);
        if (!test.ok) {
            if (test.status === 404 || test.status === 401) {
                await sql`UPDATE databases SET webhook_url = NULL WHERE id = ${row.id}`;
                return err("Discord says that webhook doesn't exist anymore, so it was removed", 400);
            }
            return err("Discord didn't accept the test message", 502);
        }
        return Response.json({ ok: true });
    }),

    "DELETE /db/:id/webhook": withAccess("owner", true, async (row) => {
        await sql`UPDATE databases SET webhook_url = NULL WHERE id = ${row.id}`;
        return new Response(null, { status: 204 });
    }),
};