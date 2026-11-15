import { sql } from "../db";
import { env } from "../env";
import type { Handler } from "../http";
import { authed } from "../services/access";
import { CloudflareError, customDomainsEnabled } from "../services/cloudflare";
import { err } from "../services/dbops";
import { DomainError, addDomain, listDomains, removeDomain } from "../services/domains";

const ID_RE = /^[a-f0-9]{16}$/;

async function load(req: Request, id: string, mutating: boolean) {
    const user = await authed(req, mutating);
    if (user instanceof Response) return user;
    if (!ID_RE.test(id)) return err("Not found", 404);

    const [app] = await sql`SELECT id, slug FROM apps WHERE id = ${id} AND user_id = ${user.id}`;
    return app ? { id: app.id as string, slug: app.slug as string } : err("Not found", 404);
}

const off = () => err("Custom domains aren't set up on this server", 501);

export const domainRoutes: Record<string, Handler> = {
    "GET /apps/:id/domains": async (req, _url, ctx) => {
        const app = await load(req, ctx.params.id ?? "", false);
        if (app instanceof Response) return app;
        if (!customDomainsEnabled()) return Response.json({ enabled: false, target: null, domains: [] });

        return Response.json({
            enabled: true,
            target: `${app.slug}.${env.APPS_DOMAIN}`,
            domains: await listDomains(app.id, app.slug),
        });
    },

    "POST /apps/:id/domains": async (req, _url, ctx) => {
        const app = await load(req, ctx.params.id ?? "", true);
        if (app instanceof Response) return app;
        if (!customDomainsEnabled()) return off();

        const body = (await req.json().catch(() => null)) as { domain?: unknown } | null;
        try {
            return Response.json({ domain: await addDomain(app.id, body?.domain) }, { status: 201 });
        } catch (e) {
            if (e instanceof DomainError) return err(e.message, e.status);
            throw e;
        }
    },

    "POST /apps/:id/domains/:domainId/check": async (req, _url, ctx) => {
        const app = await load(req, ctx.params.id ?? "", true);
        if (app instanceof Response) return app;
        if (!customDomainsEnabled()) return off();

        const domainId = ctx.params.domainId ?? "";
        if (!ID_RE.test(domainId)) return err("Not found", 404);

        await sql`UPDATE app_domains SET checked_at = NULL WHERE id = ${domainId} AND app_id = ${app.id}`;
        return Response.json({ domains: await listDomains(app.id, app.slug) });
    },

    "DELETE /apps/:id/domains/:domainId": async (req, _url, ctx) => {
        const app = await load(req, ctx.params.id ?? "", true);
        if (app instanceof Response) return app;

        const domainId = ctx.params.domainId ?? "";
        if (!ID_RE.test(domainId)) return err("Not found", 404);

        try {
            if (!(await removeDomain(app.id, domainId))) return err("Not found", 404);
        } catch (e) {
            if (e instanceof CloudflareError) return err("Couldn't remove it at Cloudflare, try again in a moment", 502);
            throw e;
        }
        return new Response(null, { status: 204 });
    },
};
