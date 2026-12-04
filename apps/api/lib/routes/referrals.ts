import { env } from "../env";
import { isPrimaryOrigin, redirect, type Handler } from "../http";
import { getSessionUser } from "../auth/session";
import { authed } from "../services/access";
import { err } from "../services/dbops";
import {
  clickReferral,
  listReferrals,
  publicReferrer,
  refCookie,
  setReferralPublic,
} from "../services/referrals";

const ID_RE = /^\d{1,18}$/;
const MONTH = 30 * 24 * 3600;

export const referralRoutes: Record<string, Handler> = {
  "POST /r/:id/visit": async (req, _url, ctx) => {
    const origin = req.headers.get("origin");
    if (origin && !isPrimaryOrigin(origin)) return err("Forbidden", 403);

    const id = ctx.params.id ?? "";
    if (!ID_RE.test(id))
      return Response.json({ referrer: null, loggedIn: false });

    const referrer = await publicReferrer(id);

    if (await getSessionUser(req))
      return Response.json({ referrer, loggedIn: true });

    void clickReferral(id, ctx.ip, req.headers.get("user-agent"));
    return Response.json(
      { referrer, loggedIn: false },
      { headers: { "Set-Cookie": refCookie(id, MONTH) } },
    );
  },

  "GET /r/:id": async (req, _url, ctx) => {
    const id = ctx.params.id ?? "";
    if (!ID_RE.test(id)) return redirect(env.FRONTEND_URL);
    if (await getSessionUser(req)) return redirect(env.FRONTEND_URL);

    void clickReferral(id, ctx.ip, req.headers.get("user-agent"));
    return redirect(`${env.FRONTEND_URL}/?signin=1&invited=1`, [
      refCookie(id, MONTH),
    ]);
  },

  "GET /referrals": async (req) => {
    const user = await authed(req, false);
    if (user instanceof Response) return user;

    return Response.json(await listReferrals(user.id));
  },

  "PATCH /referrals": async (req) => {
    const user = await authed(req, true);
    if (user instanceof Response) return user;

    const body = (await req.json().catch(() => null)) as {
      public?: unknown;
    } | null;
    if (typeof body?.public !== "boolean")
      return err('Send { "public": true } or { "public": false }', 400);

    await setReferralPublic(user.id, body.public);
    return Response.json({ public: body.public });
  },
};
