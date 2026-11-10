import { sql } from "../db";
import type { Handler } from "../http";
import { err } from "../services/dbops";
import { withAccess } from "../services/access";
import { OriginError, parseOrigins } from "../services/origins";

export const originsRoutes: Record<string, Handler> = {
    "GET /db/:id/origins": withAccess("manager", false, (row) =>
        Response.json({ origins: row.allowed_origins ?? [] }),
    ),

    "PATCH /db/:id/origins": withAccess("owner", true, async (row, req) => {
        const body = (await req.json().catch(() => null)) as { origins?: unknown } | null;

        let origins: string[];
        try {
            origins = parseOrigins(body?.origins);
        } catch (e) {
            if (e instanceof OriginError) return err(e.message, 400);
            throw e;
        }

        await sql`UPDATE databases SET allowed_origins = ${JSON.stringify(origins)}::text::jsonb WHERE id = ${row.id}`;
        return Response.json({ origins });
    }),
};