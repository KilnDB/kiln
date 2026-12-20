import { migrate } from "./lib/db";
import { preflight, withCors, type Handler } from "./lib/http";
import { getClientIp } from "./lib/ip";
import { logRequest } from "./lib/logger";
import { env } from "./lib/env";
import { createRouter } from "./lib/router";
import { BannedError, bannedResponse } from "./lib/auth/roles";
import { authRoutes } from "./lib/routes/auth";
import { imagesRoutes } from "./lib/routes/images";
import { databasesRoutes } from "./lib/routes/databases";
import { apiKeyRoutes } from "./lib/routes/apikeys";
import { adminRoutes } from "./lib/routes/admin";
import { sharingRoutes } from "./lib/routes/sharing";
import { webhookRoutes } from "./lib/routes/webhook";
import { originsRoutes } from "./lib/routes/origins";
import { appsRoutes } from "./lib/routes/apps";
import { githubRoutes } from "./lib/routes/github";
import { usageRoutes } from "./lib/routes/usage";
import { betaRoutes } from "./lib/routes/beta";
import { dbKeyRoutes } from "./lib/routes/dbkeys";
import { TosRequiredError, tosResponse } from "./lib/auth/terms";
import { termsRoutes } from "./lib/routes/terms";
import { activityRoutes } from "./lib/routes/activity";
import { internalRoutes } from "./lib/routes/internal";
import { pruneActivity } from "./lib/services/activity";
import { metricsRoutes } from "./lib/routes/metrics";
import { startMetrics } from "./lib/services/metrics";
import { domainRoutes } from "./lib/routes/domains";
import { accountRoutes } from "./lib/routes/account";
import { rateLimitRoutes } from "./lib/routes/ratelimits";
import { checkRate, tooMany } from "./lib/services/ratelimit";
import { ScopeError, scopeResponse } from "./lib/auth/scopes";
import { migrationRoutes } from "./lib/routes/migrations";
import { failInterruptedMigrations } from "./lib/services/migrations";
import { codebergRoutes } from "./lib/routes/codeberg";
import { emailAssetRoutes } from "./lib/routes/emailassets";
import { referralRoutes } from "./lib/routes/referrals";
import {
  dbSocketHandlers,
  upgradeDbSocket,
  type WsData,
} from "./lib/services/realtime";
import { ingestRoutes } from "./lib/routes/ingest";

const routes: Record<string, Handler> = {
  "GET /health": () => Response.json({ ok: true }),
  ...authRoutes,
  ...imagesRoutes,
  ...databasesRoutes,
  ...apiKeyRoutes,
  ...adminRoutes,
  ...sharingRoutes,
  ...webhookRoutes,
  ...originsRoutes,
  ...appsRoutes,
  ...githubRoutes,
  ...usageRoutes,
  ...betaRoutes,
  ...dbKeyRoutes,
  ...termsRoutes,
  ...activityRoutes,
  ...internalRoutes,
  ...metricsRoutes,
  ...domainRoutes,
  ...accountRoutes,
  ...rateLimitRoutes,
  ...migrationRoutes,
  ...codebergRoutes,
  ...emailAssetRoutes,
  ...referralRoutes,
  ...ingestRoutes,
};

const match = createRouter(routes);

await migrate();
await failInterruptedMigrations();
startMetrics();
setTimeout(pruneActivity, 60_000);
setInterval(pruneActivity, 24 * 60 * 60 * 1000);

Bun.serve<WsData>({
  port: 4000,
  websocket: dbSocketHandlers,
  idleTimeout: 120,
  maxRequestBodySize: env.MAX_UPLOAD_BYTES + 1024 * 1024,
  async fetch(req, server) {
    const startedAt = performance.now();
    const url = new URL(req.url);
    const ip = getClientIp(req, server);

    if (req.method === "OPTIONS") {
      const res = await preflight(req, url);
      logRequest(req, url, res.status, startedAt, ip);
      return res;
    }

    if (req.headers.get("upgrade")?.toLowerCase() === "websocket") {
      const m = /^\/db\/([^/]+)\/ws$/.exec(url.pathname);
      if (m) {
        const rate = checkRate(req, ip, "GET", url.pathname);
        if (!rate.ok) return withCors(req, tooMany(rate));

        const res = await upgradeDbSocket(req, server, ip, m[1]!);
        if (!res) {
          logRequest(req, url, 101, startedAt, ip);
          return; /* the connection has been upgraded */
        }
        logRequest(req, url, res.status, startedAt, ip);
        return withCors(req, res);
      }
    }

    const matched = match(req.method, url.pathname);

    const rate = checkRate(req, ip, req.method, url.pathname);

    let response: Response;
    if (!rate.ok) {
      response = tooMany(rate);
    } else {
      try {
        response = matched
          ? await matched.handler(req, url, { ip, params: matched.params })
          : Response.json({ error: "Not found" }, { status: 404 });
      } catch (err) {
        if (err instanceof BannedError) {
          response = bannedResponse();
        } else if (err instanceof ScopeError) {
          response = scopeResponse(err.scope);
        } else if (err instanceof TosRequiredError) {
          response = tosResponse();
        } else {
          console.error(err);
          response = Response.json(
            { error: "Internal server error" },
            { status: 500 },
          );
        }
      }

      try {
        for (const [name, value] of Object.entries(rate.headers))
          response.headers.set(name, value);
      } catch {}
    }

    logRequest(req, url, response.status, startedAt, ip);
    return withCors(req, response);
  },
});

console.log("running");
