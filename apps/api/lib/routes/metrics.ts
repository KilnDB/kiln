import { sql } from "../db";
import type { Handler } from "../http";
import { authed, withAccess } from "../services/access";
import { err } from "../services/dbops";
import { appSeries, dbSeries, isRange } from "../services/metrics";

const APP_ID_RE = /^[a-f0-9]{16}$/;

const rangeOf = (url: URL) => {
    const r = url.searchParams.get("range") ?? "1h";
    return isRange(r) ? r : null;
};

export const metricsRoutes: Record<string, Handler> = {
    "GET /apps/:id/metrics": async (req, url, ctx) => {
        const user = await authed(req, false);
        if (user instanceof Response) return user;

        const id = ctx.params.id ?? "";
        const range = rangeOf(url);
        if (!range) return err("range must be 1h, 6h, 24h or 7d", 400);
        if (!APP_ID_RE.test(id)) return err("Not found", 404);

        const [app] = await sql`SELECT id FROM apps WHERE id = ${id} AND user_id = ${user.id}`;
        if (!app) return err("Not found", 404);

        return Response.json(await appSeries(id, range));
    },

    "GET /db/:id/metrics": withAccess("member", false, async (row, req) => {
        const range = rangeOf(new URL(req.url));
        if (!range) return err("range must be 1h, 6h, 24h or 7d", 400);
        return Response.json(await dbSeries(row.id, range));
    }),
};
