import { env } from "../env";
import type { Handler } from "../http";
import { authed } from "../services/access";

export const ingestRoutes: Record<string, Handler> = {
  "GET /ingest": async (req) => {
    const user = await authed(req, false);
    if (user instanceof Response) return user;

    return Response.json({
      ingest: { id: user.id, url: `${env.MEDIA_URL}/ingest` },
    });
  },
};
