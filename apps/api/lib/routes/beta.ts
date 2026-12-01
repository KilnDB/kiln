import { sql } from "../db";
import { env } from "../env";
import { redirect, type Handler } from "../http";
import { randomToken, stateCookie } from "../auth/session";
import { err } from "../services/dbops";
import { TOKEN_RE, betaCookie, hashToken, maskEmail } from "../services/beta";
import {
  authorizeUrl,
  enabled,
  isProvider,
  type Provider,
} from "../auth/providers";

async function findOpen(token: string) {
  if (!TOKEN_RE.test(token)) return null;
  const [invite] = await sql`
        SELECT email, expires_at FROM beta_invites
        WHERE token_hash = ${hashToken(token)} AND used_at IS NULL AND expires_at > now()
    `;
  return invite ?? null;
}

export const betaRoutes: Record<string, Handler> = {
  "GET /beta/:token": async (_req, _url, ctx) => {
    const invite = await findOpen(ctx.params.token ?? "");
    if (!invite)
      return err("This invite link is invalid or has already been used", 404);
    return Response.json({
      invite: { email: maskEmail(invite.email), expires_at: invite.expires_at },
    });
  },

  "GET /beta/:token/start": async (_req, url, ctx) => {
    const token = ctx.params.token ?? "";
    const asked = url.searchParams.get("provider");
    const provider: Provider = isProvider(asked) ? asked : "github";

    if (!enabled(provider) || !(await findOpen(token)))
      return redirect(`${env.FRONTEND_URL}/beta/${token}`);

    const state = `${randomToken()}.login`;
    return redirect(authorizeUrl(provider, state), [
      stateCookie(state),
      betaCookie(token),
    ]);
  },
};
