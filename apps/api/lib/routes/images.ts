import { sql } from "../db";
import { env } from "../env";
import { hasBadOrigin, type Handler } from "../http";
import { getSessionUser } from "../auth/session";
import {
    ProcessorRejectedError,
    deleteFromProcessor,
    sendToProcessor,
} from "../services/processor";

const ID_PATTERN = /^[a-f0-9]{32}$/;

function intParam(value: string | null, min: number, max: number, fallback: number) {
    const n = Number.parseInt(value ?? "", 10);
    if (Number.isNaN(n)) return fallback;
    return Math.min(max, Math.max(min, n));
}

export const imagesRoutes: Record<string, Handler> = {
    "GET /images": async (req, url) => {
        const user = await getSessionUser(req);
        if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

        const limit = intParam(url.searchParams.get("limit"), 1, 100, 50);
        const offset = intParam(url.searchParams.get("offset"), 0, 1_000_000, 0);

        const rows = await sql`
            SELECT id, variants, created_at
            FROM images
            WHERE user_id = ${user.id}
            ORDER BY created_at DESC, id
            LIMIT ${limit + 1} OFFSET ${offset}
        `;

        return Response.json({
            images: rows.slice(0, limit),
            hasMore: rows.length > limit,
        });
    },

    "POST /images": async (req) => {
        if (hasBadOrigin(req)) {
            return Response.json({ error: "Forbidden" }, { status: 403 });
        }

        const user = await getSessionUser(req);
        if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

        let file: unknown;
        try {
            file = (await req.formData()).get("file");
        } catch {
            return Response.json(
                { error: "Expected multipart/form-data with a 'file' field" },
                { status: 400 },
            );
        }
        if (!(file instanceof File)) {
            return Response.json({ error: "Missing 'file' field" }, { status: 400 });
        }
        if (file.size === 0) {
            return Response.json({ error: "File is empty" }, { status: 400 });
        }
        if (file.size > env.MAX_UPLOAD_BYTES) {
            return Response.json({ error: "File too large" }, { status: 413 });
        }

        let processed;
        try {
            processed = await sendToProcessor(file);
        } catch (err) {
            if (err instanceof ProcessorRejectedError) {
                return Response.json({ error: err.message }, { status: err.status });
            }
            console.error("Image processor failed:", err);
            return Response.json({ error: "Image service unavailable" }, { status: 502 });
        }

        const [image] = await sql`
            INSERT INTO images (id, user_id, variants)
            VALUES (${processed.id}, ${user.id}, ${JSON.stringify(processed.variants)}::text::jsonb)
            RETURNING id, variants, created_at
        `;

        return Response.json({ image }, { status: 201 });
    },

    "DELETE /images/:id": async (req, _url, ctx) => {
        if (hasBadOrigin(req)) {
            return Response.json({ error: "Forbidden" }, { status: 403 });
        }

        const user = await getSessionUser(req);
        if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

        const id = ctx.params.id ?? "";
        if (!ID_PATTERN.test(id)) {
            return Response.json({ error: "Not found" }, { status: 404 });
        }

        const [image] = await sql`
            SELECT id FROM images WHERE id = ${id} AND user_id = ${user.id}
        `;
        if (!image) return Response.json({ error: "Not found" }, { status: 404 });

        try {
            await deleteFromProcessor(id);
        } catch (err) {
            console.error("Image processor delete failed:", err);
            return Response.json({ error: "Image service unavailable" }, { status: 502 });
        }

        await sql`DELETE FROM images WHERE id = ${id} AND user_id = ${user.id}`;
        return new Response(null, { status: 204 });
    },
};