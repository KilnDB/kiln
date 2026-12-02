import { renderHero } from "../email/hero";
import { isHeroId } from "../email/heroes";
import { isIconId, renderIcon } from "../email/icons";
import type { Handler } from "../http";

const png = (data: Buffer | null) =>
    data
        ? new Response(new Uint8Array(data), {
              headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=31536000, immutable" },
          })
        : new Response("Not found", { status: 404 });

export const emailAssetRoutes: Record<string, Handler> = {
    "GET /email/hero/:id": (_req, _url, ctx) => {
        const id = (ctx.params.id ?? "").replace(/\.png$/, "");
        return png(isHeroId(id) ? renderHero(id) : null);
    },

    "GET /email/icon/:id": (_req, _url, ctx) => {
        const id = (ctx.params.id ?? "").replace(/\.png$/, "");
        return png(isIconId(id) ? renderIcon(id) : null);
    },
};
