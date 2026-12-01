import { createHmac, timingSafeEqual } from "node:crypto";
import { sql } from "../db";
import { codebergEnabled } from "../auth/codeberg";
import type { Handler } from "../http";
import { authed } from "../services/access";
import { deployApp, type AppRow } from "../services/appdeploy";
import {
    CodebergAccessError,
    codebergToken,
    listCodebergRepos,
} from "../services/codeberg-repos";
import { err } from "../services/dbops";
import { apiOrigin } from "../services/github-app";
import { decrypt } from "../services/secrets";

const APP_ID_RE = /^[a-f0-9]{16}$/;

function validSignature(raw: string, secret: string, header: string): boolean {
    if (!header) return false;
    const expected = createHmac("sha256", secret).update(raw).digest();
    const got = Buffer.from(header, "hex");
    return got.length === expected.length && timingSafeEqual(got, expected);
}

export const codebergRoutes: Record<string, Handler> = {
    "GET /codeberg": async (req) => {
        const user = await authed(req, false);
        if (user instanceof Response) return user;
        if (!codebergEnabled()) return Response.json({ enabled: false });

        const [identity] = await sql`
            SELECT username FROM identities WHERE user_id = ${user.id} AND provider = 'codeberg'
        `;
        return Response.json({
            enabled: true,
            connectUrl: `${apiOrigin()}/auth/codeberg?repos=1`,
            account: identity?.username ?? null,
            connected: !!identity && !!(await codebergToken(user.id)),
        });
    },

    "GET /codeberg/repos": async (req, url) => {
        if (!codebergEnabled()) return err("Codeberg isn't set up on this server", 503);
        const user = await authed(req, false);
        if (user instanceof Response) return user;

        const [identity] = await sql`
            SELECT provider_id FROM identities WHERE user_id = ${user.id} AND provider = 'codeberg'
        `;
        if (!identity) return err("Connect Codeberg first", 409);

        const token = await codebergToken(user.id);
        if (!token) return err("Reconnect Codeberg", 409);

        try {
            const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
            const repos = (await listCodebergRepos(token, String(identity.provider_id)))
                .filter((r) => !q || r.full_name.toLowerCase().includes(q))
                .slice(0, 200);
            return Response.json({ repos });
        } catch (e) {
            if (e instanceof CodebergAccessError) return err("Reconnect Codeberg", 409);
            console.error("Listing Codeberg repos failed:", e);
            return err("Codeberg didn't respond", 502);
        }
    },

    "DELETE /codeberg": async (req) => {
        const user = await authed(req, true);
        if (user instanceof Response) return user;
        await sql`DELETE FROM codeberg_tokens WHERE user_id = ${user.id}`;
        return new Response(null, { status: 204 });
    },

    "GET /apps/:id/codeberg-webhook": async (req, _url, ctx) => {
        const user = await authed(req, false);
        if (user instanceof Response) return user;

        const id = ctx.params.id ?? "";
        if (!APP_ID_RE.test(id)) return err("Not found", 404);

        const [app] = await sql`
            SELECT id, repo_ref, webhook_secret FROM apps
            WHERE id = ${id} AND user_id = ${user.id} AND provider = 'codeberg'
        `;
        if (!app?.webhook_secret) return err("Not found", 404);

        return Response.json({
            url: `${apiOrigin()}/hooks/codeberg/${app.id}`,
            secret: decrypt(app.webhook_secret),
            branch: app.repo_ref,
        });
    },

    "POST /hooks/codeberg/:appId": async (req, _url, ctx) => {
        const id = ctx.params.appId ?? "";
        if (!APP_ID_RE.test(id)) return err("Not found", 404);

        const raw = await req.text();
        if (raw.length > 5_000_000) return err("Too large", 413);

        const [app] = await sql`
            SELECT a.*, u.role AS owner_role FROM apps a
            JOIN users u ON u.id = a.user_id
            WHERE a.id = ${id} AND a.provider = 'codeberg'
        `;
        if (!app?.webhook_secret) return err("Not found", 404);

        const signature =
            req.headers.get("x-forgejo-signature") ??
            req.headers.get("x-gitea-signature") ??
            (req.headers.get("x-hub-signature-256") ?? "").replace(/^sha256=/, "");
        if (!validSignature(raw, decrypt(app.webhook_secret), signature)) return err("Bad signature", 401);

        const event = req.headers.get("x-forgejo-event") ?? req.headers.get("x-gitea-event") ?? "";
        if (event !== "push") return Response.json({ ok: true });

        let payload: any;
        try {
            payload = JSON.parse(raw);
        } catch {
            return err("Bad payload", 400);
        }

        const ref = String(payload.ref ?? "");
        const branch = ref.startsWith("refs/heads/") ? ref.slice("refs/heads/".length) : null;
        const wanted = app.auto_deploy && app.owner_role !== "banned" && !payload.deleted && branch === app.repo_ref;

        if (wanted) {
            void deployApp(app as AppRow, { queue: true }).catch((e) =>
                console.error(`Auto-deploy failed for app ${app.id}:`, e),
            );
        }

        return Response.json({ ok: true });
    },
};
