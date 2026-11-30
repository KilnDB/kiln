import { sql } from "../db";
import type { Handler } from "../http";
import { requireAdmin } from "../auth/roles";
import { deleteFromProcessor } from "../services/processor";
import type { DbRow } from "../services/databases";
import { stopContainer } from "../services/databases";
import {
  dbView,
  deleteDb,
  editDb,
  err,
  getDbById,
  lifecycleDb,
  queryDb,
  setDbStatus,
} from "../services/dbops";
import { runner } from "../services/runner";
import {
  CEILING,
  LimitError,
  PLANS,
  getUsage,
  numOrNull,
  overrideColumn,
  parseLimit,
  parseOverride,
  resolveLimits,
} from "../services/limits";
import { EMAIL_RE, hashToken, inviteUrl, newToken } from "../services/beta";
import { purgeUser } from "../services/purge";
import { MergeError, mergeUsers, previewMerge } from "../services/merge";

const USER_ID_RE = /^\d{1,18}$/;
const IMAGE_ID_RE = /^[a-f0-9]{32}$/;

function intParam(
  value: string | null,
  min: number,
  max: number,
  fallback: number,
) {
  const n = Number.parseInt(value ?? "", 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

const anyDb =
  (
    mutating: boolean,
    run: (row: DbRow, req: Request) => Promise<Response> | Response,
  ): Handler =>
  async (req, _url, ctx) => {
    const admin = await requireAdmin(req, mutating);
    if (admin instanceof Response) return admin;

    const row = await getDbById(ctx.params.id ?? "");
    if (!row) return err("Not found", 404);
    return run(row, req);
  };

export const adminRoutes: Record<string, Handler> = {
  "GET /admin/stats": async (req) => {
    const admin = await requireAdmin(req, false);
    if (admin instanceof Response) return admin;

    const [stats] = await sql`
            SELECT
                (SELECT count(*) FROM users)::int AS users,
                (SELECT count(*) FROM databases)::int AS databases,
                (SELECT count(*) FROM databases WHERE status = 'running')::int AS running_databases,
                (SELECT count(*) FROM images)::int AS images
        `;
    return Response.json({ stats });
  },

  "GET /admin/users": async (req, url) => {
    const admin = await requireAdmin(req, false);
    if (admin instanceof Response) return admin;

    const q = (url.searchParams.get("q") ?? "").trim().slice(0, 64);
    const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
    const limit = intParam(url.searchParams.get("limit"), 1, 100, 25);
    const offset = intParam(url.searchParams.get("offset"), 0, 1_000_000, 0);

    const rows = await sql`
            SELECT u.id, u.username, u.name, u.avatar_url, u.role, u.created_at,
                   (SELECT count(*) FROM databases d WHERE d.user_id = u.id)::int AS database_count,
                   (SELECT count(*) FROM images i WHERE i.user_id = u.id)::int AS image_count
            FROM users u
            WHERE u.username ILIKE ${like} OR u.id::text = ${q}
            ORDER BY u.created_at DESC, u.id
            LIMIT ${limit + 1} OFFSET ${offset}
        `;
    return Response.json({
      users: rows.slice(0, limit),
      hasMore: rows.length > limit,
    });
  },

  "GET /admin/users/:userId": async (req, _url, ctx) => {
    const admin = await requireAdmin(req, false);
    if (admin instanceof Response) return admin;

    const userId = ctx.params.userId ?? "";
    if (!USER_ID_RE.test(userId)) return err("Not found", 404);

    const [user] = await sql`
            SELECT id, github_id, username, name, email, avatar_url, role, created_at
            FROM users WHERE id = ${userId}
        `;
    if (!user) return err("Not found", 404);

    const databases = await sql`
            SELECT * FROM databases WHERE user_id = ${userId} ORDER BY created_at DESC
        `;
    const [{ count }] = await sql`
            SELECT count(*)::int AS count FROM images WHERE user_id = ${userId}
        `;

    const [info, usage] = await Promise.all([
      resolveLimits(userId),
      getUsage(userId),
    ]);

    return Response.json({
      user,
      databases: databases.map((d: DbRow) => dbView(d)),
      imageCount: count,
      plan: info.plan,
      limits: {
        plan: info.planLimits,
        overrides: info.overrides,
        effective: info.limits,
      },
      usage,
    });
  },

  "GET /admin/users/:userId/images": async (req, url, ctx) => {
    const admin = await requireAdmin(req, false);
    if (admin instanceof Response) return admin;

    const userId = ctx.params.userId ?? "";
    if (!USER_ID_RE.test(userId)) return err("Not found", 404);

    const limit = intParam(url.searchParams.get("limit"), 1, 100, 24);
    const offset = intParam(url.searchParams.get("offset"), 0, 1_000_000, 0);

    const rows = await sql`
            SELECT id, variants, created_at, name, mime, kind
            FROM images
            WHERE user_id = ${userId}
            ORDER BY created_at DESC, id
            LIMIT ${limit + 1} OFFSET ${offset}
        `;
    return Response.json({
      images: rows.slice(0, limit),
      hasMore: rows.length > limit,
    });
  },

  "PATCH /admin/users/:userId/role": async (req, _url, ctx) => {
    const admin = await requireAdmin(req, true);
    if (admin instanceof Response) return admin;

    const userId = ctx.params.userId ?? "";
    if (!USER_ID_RE.test(userId)) return err("Not found", 404);
    if (userId === admin.id) return err("You can't change your own role", 400);

    const body = (await req.json().catch(() => null)) as {
      role?: unknown;
    } | null;
    const role = body?.role;
    if (
      role !== null &&
      role !== "admin" &&
      role !== "banned" &&
      role !== "beta"
    ) {
      return err("role must be 'admin', 'beta', 'banned' or null", 400);
    }

    const [user] = await sql`
            UPDATE users SET role = ${role}, updated_at = now()
            WHERE id = ${userId}
            RETURNING id, username, role
        `;
    if (!user) return err("Not found", 404);

    console.log(
      `[admin] ${admin.username} set role of ${user.username} (${user.id}) to ${role ?? "none"}`,
    );

    /* a ban also stops everything of theirs that's running */
    let paused = 0;
    let failed = 0;
    if (role === "banned") {
      const running = await sql`
                SELECT * FROM databases WHERE user_id = ${userId} AND status = 'running'
            `;
      for (const d of running as DbRow[]) {
        try {
          await stopContainer(d.container);
          await setDbStatus(d.id, "paused");
          paused++;
        } catch (e) {
          console.error("Failed to pause database during ban:", e);
          failed++;
        }
      }
      const apps = await sql`SELECT id FROM apps WHERE user_id = ${userId}`;
      for (const a of apps as { id: string }[])
        await runner.stop(a.id).catch(() => {});
    }

    return Response.json({ user, paused, failed });
  },

  "GET /admin/databases": async (req, url) => {
    const admin = await requireAdmin(req, false);
    if (admin instanceof Response) return admin;

    const limit = intParam(url.searchParams.get("limit"), 1, 100, 25);
    const offset = intParam(url.searchParams.get("offset"), 0, 1_000_000, 0);

    const rows = await sql`
            SELECT d.*, u.username AS owner_username
            FROM databases d
            JOIN users u ON u.id = d.user_id
            ORDER BY d.created_at DESC, d.id
            LIMIT ${limit + 1} OFFSET ${offset}
        `;
    return Response.json({
      databases: rows
        .slice(0, limit)
        .map((r: DbRow & { owner_username: string }) => ({
          ...dbView(r),
          user_id: r.user_id,
          owner: r.owner_username,
        })),
      hasMore: rows.length > limit,
    });
  },

  "GET /admin/databases/:id": anyDb(false, async (row) => {
    const [owner] = await sql`
            SELECT id, username, avatar_url FROM users WHERE id = ${row.user_id}
        `;
    return Response.json({ database: dbView(row, true), owner: owner ?? null });
  }),

  "PATCH /admin/databases/:id/edit": anyDb(true, async (row, req) =>
    editDb(row, await req.json().catch(() => null)),
  ),
  "DELETE /admin/databases/:id/delete": anyDb(true, (row) => deleteDb(row)),
  "POST /admin/databases/:id/start": anyDb(true, (row) =>
    lifecycleDb(row, "start"),
  ),
  "POST /admin/databases/:id/pause": anyDb(true, (row) =>
    lifecycleDb(row, "pause"),
  ),
  "POST /admin/databases/:id/restart": anyDb(true, (row) =>
    lifecycleDb(row, "restart"),
  ),
  "POST /admin/databases/:id/query": anyDb(true, async (row, req) =>
    queryDb(row, await req.json().catch(() => null)),
  ),

  "GET /admin/users/:userId/merge-preview": async (req, url, ctx) => {
    const admin = await requireAdmin(req, false);
    if (admin instanceof Response) return admin;

    const intoId = ctx.params.userId ?? "";
    const fromId = url.searchParams.get("from") ?? "";
    if (!USER_ID_RE.test(intoId) || !USER_ID_RE.test(fromId))
      return err("Not found", 404);

    const preview = await previewMerge(intoId, fromId);
    return preview ? Response.json({ preview }) : err("Not found", 404);
  },

  "POST /admin/users/:userId/merge": async (req, _url, ctx) => {
    const admin = await requireAdmin(req, true);
    if (admin instanceof Response) return admin;

    const intoId = ctx.params.userId ?? "";
    const body = (await req.json().catch(() => null)) as {
      from?: unknown;
      confirm?: unknown;
    } | null;
    const fromId = String(body?.from ?? "");
    if (!USER_ID_RE.test(intoId) || !USER_ID_RE.test(fromId))
      return err("Not found", 404);

    const preview = await previewMerge(intoId, fromId);
    if (!preview) return err("Not found", 404);
    if (body?.confirm !== preview.from.username) {
      return err(
        `Type their username (${preview.from.username}) to confirm`,
        400,
      );
    }

    try {
      return Response.json({
        ok: true,
        ...(await mergeUsers(preview, admin.username)),
      });
    } catch (e) {
      if (e instanceof MergeError) return err(e.message, 409);
      throw e;
    }
  },

  "DELETE /admin/images/:id": async (req, _url, ctx) => {
    const admin = await requireAdmin(req, true);
    if (admin instanceof Response) return admin;

    const id = ctx.params.id ?? "";
    if (!IMAGE_ID_RE.test(id)) return err("Not found", 404);

    const [image] = await sql`SELECT id FROM images WHERE id = ${id}`;
    if (!image) return err("Not found", 404);

    try {
      await deleteFromProcessor(id);
    } catch (e) {
      console.error("Image processor delete failed:", e);
      return err("Image service unavailable", 502);
    }

    await sql`DELETE FROM images WHERE id = ${id}`;
    return new Response(null, { status: 204 });
  },

  "GET /admin/limits": async (req) => {
    const admin = await requireAdmin(req, false);
    if (admin instanceof Response) return admin;

    const rows = await sql`
            SELECT role, max_databases, max_apps, max_cdn_bytes FROM role_limits
            ORDER BY CASE role WHEN 'default' THEN 0 WHEN 'beta' THEN 1 ELSE 2 END
        `;
    return Response.json({
      roles: rows.map((r: any) => ({
        role: r.role,
        databases: numOrNull(r.max_databases),
        apps: numOrNull(r.max_apps),
        cdn_bytes: numOrNull(r.max_cdn_bytes),
      })),
    });
  },

  "PATCH /admin/limits/:role": async (req, _url, ctx) => {
    const admin = await requireAdmin(req, true);
    if (admin instanceof Response) return admin;

    const role = ctx.params.role ?? "";
    if (!(PLANS as readonly string[]).includes(role))
      return err("Not found", 404);

    const body = (await req.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body) return err("Expected a JSON body", 400);

    const [cur] =
      await sql`SELECT max_databases, max_apps, max_cdn_bytes FROM role_limits WHERE role = ${role}`;

    try {
      const databases =
        "databases" in body
          ? parseLimit(body.databases, CEILING.databases, "databases")
          : numOrNull(cur?.max_databases);
      const apps =
        "apps" in body
          ? parseLimit(body.apps, CEILING.apps, "apps")
          : numOrNull(cur?.max_apps);
      const cdn =
        "cdn_bytes" in body
          ? parseLimit(body.cdn_bytes, CEILING.cdn_bytes, "cdn_bytes")
          : numOrNull(cur?.max_cdn_bytes);

      await sql`
                UPDATE role_limits SET max_databases = ${databases}, max_apps = ${apps}, max_cdn_bytes = ${cdn}
                WHERE role = ${role}
            `;
    } catch (e) {
      if (e instanceof LimitError) return err(e.message, 400);
      throw e;
    }
    return Response.json({ ok: true });
  },

  "PATCH /admin/users/:userId/limits": async (req, _url, ctx) => {
    const admin = await requireAdmin(req, true);
    if (admin instanceof Response) return admin;

    const userId = ctx.params.userId ?? "";
    if (!USER_ID_RE.test(userId)) return err("Not found", 404);

    const body = (await req.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body) return err("Expected a JSON body", 400);

    const [cur] =
      await sql`SELECT max_databases, max_apps, max_cdn_bytes FROM users WHERE id = ${userId}`;
    if (!cur) return err("Not found", 404);

    try {
      const databases =
        "databases" in body
          ? overrideColumn(
              parseOverride(body.databases, CEILING.databases, "databases"),
            )
          : numOrNull(cur.max_databases);
      const apps =
        "apps" in body
          ? overrideColumn(parseOverride(body.apps, CEILING.apps, "apps"))
          : numOrNull(cur.max_apps);
      const cdn =
        "cdn_bytes" in body
          ? overrideColumn(
              parseOverride(body.cdn_bytes, CEILING.cdn_bytes, "cdn_bytes"),
            )
          : numOrNull(cur.max_cdn_bytes);

      await sql`
                UPDATE users SET max_databases = ${databases}, max_apps = ${apps}, max_cdn_bytes = ${cdn}, updated_at = now()
                WHERE id = ${userId}
            `;
    } catch (e) {
      if (e instanceof LimitError) return err(e.message, 400);
      throw e;
    }
    return Response.json({ ok: true });
  },

  "GET /admin/beta": async (req) => {
    const admin = await requireAdmin(req, false);
    if (admin instanceof Response) return admin;

    const rows = await sql`
            SELECT i.id, i.email, i.note, i.created_at, i.expires_at, i.used_at,
                   cb.username AS created_by, ub.username AS used_by
            FROM beta_invites i
            LEFT JOIN users cb ON cb.id = i.created_by
            LEFT JOIN users ub ON ub.id = i.used_by
            ORDER BY i.created_at DESC
            LIMIT 100
        `;
    const now = Date.now();
    return Response.json({
      invites: rows.map((r: any) => ({
        ...r,
        status: r.used_at
          ? "used"
          : new Date(r.expires_at).getTime() < now
            ? "expired"
            : "pending",
      })),
    });
  },

  "POST /admin/beta": async (req) => {
    const admin = await requireAdmin(req, true);
    if (admin instanceof Response) return admin;

    const body = (await req.json().catch(() => null)) as {
      email?: unknown;
      note?: unknown;
      days?: unknown;
    } | null;

    const email =
      typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    if (email.length > 254 || !EMAIL_RE.test(email))
      return err("Enter a valid email address", 400);

    const days = Math.min(
      30,
      Math.max(1, Math.floor(Number(body?.days ?? 7)) || 7),
    );
    const note =
      typeof body?.note === "string" && body.note.trim()
        ? body.note.trim().slice(0, 200)
        : null;

    const [{ open }] = await sql`
            SELECT count(*)::int AS open FROM beta_invites WHERE used_at IS NULL AND expires_at > now()
        `;
    if (open >= 200)
      return err("There are already 200 open invites, revoke some first", 400);

    const token = newToken();
    const id = Buffer.from(crypto.getRandomValues(new Uint8Array(8))).toString(
      "hex",
    );
    const [invite] = await sql`
            INSERT INTO beta_invites (id, token_hash, email, note, created_by, expires_at)
            VALUES (${id}, ${hashToken(token)}, ${email}, ${note}, ${admin.id}, now() + ${days} * interval '1 day')
            RETURNING expires_at
        `;

    return Response.json(
      {
        invite: {
          id,
          email,
          url: inviteUrl(token),
          expires_at: invite.expires_at,
        },
      },
      { status: 201 },
    );
  },

  "DELETE /admin/beta/:id": async (req, _url, ctx) => {
    const admin = await requireAdmin(req, true);
    if (admin instanceof Response) return admin;

    const id = ctx.params.id ?? "";
    if (!/^[a-f0-9]{16}$/.test(id)) return err("Not found", 404);

    const gone =
      await sql`DELETE FROM beta_invites WHERE id = ${id} AND used_at IS NULL RETURNING id`;
    if (gone.length === 0) return err("Not found", 404);
    return new Response(null, { status: 204 });
  },

  "DELETE /admin/users/:userId": async (req, _url, ctx) => {
    const admin = await requireAdmin(req, true);
    if (admin instanceof Response) return admin;

    const userId = ctx.params.userId ?? "";
    if (!USER_ID_RE.test(userId)) return err("Not found", 404);
    if (userId === String(admin.id))
      return err("You can't delete your own account here", 400);

    const [target] =
      await sql`SELECT id, username, role FROM users WHERE id = ${userId}`;
    if (!target) return err("Not found", 404);
    if (target.role === "admin")
      return err("Remove their admin role first", 409);

    const body = (await req.json().catch(() => null)) as {
      confirm?: unknown;
      force?: unknown;
    } | null;
    if (body?.confirm !== target.username) {
      return err(`Type their username (${target.username}) to confirm`, 400);
    }

    console.log(
      `[admin] ${admin.username} deleting user ${target.username} (${target.id})`,
    );

    const result = await purgeUser(userId, body?.force === true);
    if (!result.ok) {
      return Response.json(
        {
          error: "Some of their things couldn't be removed",
          detail: result.failures.join("\n"),
        },
        { status: 502 },
      );
    }
    return Response.json({ ok: true, deleted: result.counts });
  },
};
