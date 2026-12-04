import { env } from "../env";
import {
  getCookie,
  redirect,
  type Handler,
  type RequestContext,
} from "../http";
import { logAuthEvent } from "../auth/events";
import { exchangeCodebergFull } from "../auth/codeberg";
import { linkIdentity, loginWith } from "../auth/identity";
import {
  authorizeUrl,
  enabled,
  enabledProviders,
  exchange,
  fetchProfile,
  verifiedEmails,
  type Provider,
} from "../auth/providers";
import {
  STATE_COOKIE,
  clearSessionCookie,
  clearStateCookie,
  createSession,
  deleteSession,
  getSessionUser,
  randomToken,
  sessionCookie,
  stateCookie,
} from "../auth/session";
import { describeAgent, logActivity } from "../services/activity";
import { BETA_COOKIE, betaCookie, redeemBetaInvite } from "../services/beta";
import { saveCodebergToken } from "../services/codeberg-repos";
import { sendWelcomeEmail } from "../email";
import { REF_COOKIE, recordReferral, refCookie } from "../services/referrals";

type Mode = "login" | "link" | "repos";

const REPOS_SCOPE = "read:user read:repository";

const loginError = (reason: string, req: Request, ctx: RequestContext) => {
  void logAuthEvent("login_failed", req, ctx.ip);
  return redirect(`${env.FRONTEND_URL}/?signin=1&error=${reason}`, [
    clearStateCookie(),
  ]);
};

const settingsUrl = (query: string) =>
  `${env.FRONTEND_URL}/settings/account?${query}`;
const appsUrl = (query: string) =>
  `${env.FRONTEND_URL}/dashboard/apps/new?${query}`;

const stateFor = (mode: Mode) => `${randomToken()}.${mode}`;
const modeOf = (state: string | null): Mode =>
  state?.endsWith(".link")
    ? "link"
    : state?.endsWith(".repos")
      ? "repos"
      : "login";

async function start(
  provider: Provider,
  req: Request,
  url: URL,
): Promise<Response> {
  if (!enabled(provider))
    return redirect(`${env.FRONTEND_URL}/?signin=1&error=disabled`);

  const mode: Mode =
    provider === "codeberg" && url.searchParams.get("repos") === "1"
      ? "repos"
      : url.searchParams.get("link") === "1"
        ? "link"
        : "login";

  if (mode !== "login" && !(await getSessionUser(req)))
    return redirect(`${env.FRONTEND_URL}/?signin=1`);

  const state = stateFor(mode);
  return redirect(
    authorizeUrl(provider, state, mode === "repos" ? REPOS_SCOPE : undefined),
    [stateCookie(state)],
  );
}

async function finish(
  provider: Provider,
  req: Request,
  url: URL,
  ctx: RequestContext,
): Promise<Response> {
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const mode = modeOf(state);

  const fail = (reason: string) =>
    mode === "link"
      ? redirect(settingsUrl(`link_error=${reason}`), [clearStateCookie()])
      : mode === "repos"
        ? redirect(appsUrl(`codeberg=${reason}`), [clearStateCookie()])
        : loginError(reason, req, ctx);

  if (!enabled(provider)) return fail("disabled");
  if (url.searchParams.get("error")) return fail("access_denied");
  if (!code || !state || state !== getCookie(req, STATE_COOKIE))
    return fail("invalid_state");

  try {
    const tokens = mode === "repos" ? await exchangeCodebergFull(code) : null;
    const token = tokens?.token ?? (await exchange(provider, code));
    const profile = await fetchProfile(provider, token);

    if (mode === "repos" && tokens) {
      const me = await getSessionUser(req);
      if (!me) return fail("invalid_state");

      const result = await linkIdentity(me.id, profile);
      if (result === "taken" || result === "have") return fail(result);

      await saveCodebergToken(me.id, tokens);
      logActivity({
        userId: me.id,
        kind: "identity.linked",
        detail: { provider },
      });
      return redirect(appsUrl("codeberg=connected"), [clearStateCookie()]);
    }

    if (mode === "link") {
      const me = await getSessionUser(req);
      if (!me) return fail("invalid_state");

      const result = await linkIdentity(me.id, profile);
      if (result !== "ok") return fail(result);

      logActivity({
        userId: me.id,
        kind: "identity.linked",
        detail: { provider },
      });
      return redirect(settingsUrl(`linked=${provider}`), [clearStateCookie()]);
    }

    const { user, created } = await loginWith(profile);
    const sessionToken = await createSession(user.id);

    await logAuthEvent("login", req, ctx.ip, user.id);
    logActivity({
      userId: user.id,
      kind: "login",
      detail: {
        ...describeAgent(req.headers.get("user-agent")),
        via: provider,
      },
      notify: true,
    });

    if (created) {
      void sendWelcomeEmail(user, provider);
      void recordReferral(user, getCookie(req, REF_COOKIE));
    }

    const cookies = [
      sessionCookie(sessionToken),
      clearStateCookie(),
      refCookie("", 0),
    ];
    let destination = env.FRONTEND_URL;

    const invite = getCookie(req, BETA_COOKIE);
    if (invite) {
      cookies.push(betaCookie("", 0));
      const result = await redeemBetaInvite(
        invite,
        user,
        await verifiedEmails(provider, token),
      );

      if (result === "granted")
        destination = `${env.FRONTEND_URL}/dashboard?welcome=beta`;
      else if (result === "admin")
        destination = `${env.FRONTEND_URL}/dashboard`;
      else destination = `${env.FRONTEND_URL}/beta/${invite}?result=${result}`;
    }

    return redirect(destination, cookies);
  } catch (err) {
    console.error(err);
    return fail(`${provider}_failed`);
  }
}

export const authRoutes: Record<string, Handler> = {
  "GET /auth/providers": () => Response.json({ providers: enabledProviders() }),

  "GET /auth/github": (req, url) => start("github", req, url),
  "GET /auth/github/callback": (req, url, ctx) =>
    finish("github", req, url, ctx),

  "GET /auth/codeberg": (req, url) => start("codeberg", req, url),
  "GET /auth/codeberg/callback": (req, url, ctx) =>
    finish("codeberg", req, url, ctx),

  "GET /auth/me": async (req) => {
    const user = await getSessionUser(req);
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    return Response.json({ user });
  },

  "POST /auth/logout": async (req, _url, ctx) => {
    const user = await getSessionUser(req);
    await deleteSession(req);
    await logAuthEvent("logout", req, ctx.ip, user?.id ?? null);

    const headers = new Headers();
    headers.append("Set-Cookie", clearSessionCookie());
    return Response.json({ ok: true }, { headers });
  },
};
