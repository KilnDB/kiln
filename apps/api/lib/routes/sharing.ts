import { sql } from "../db";
import { env } from "../env";
import { randomToken } from "../auth/session";
import type { Handler } from "../http";
import { err } from "../services/dbops";
import { authed, withAccess } from "../services/access";
import { announceDb } from "../services/notify";

const INVITE_TTL_DAYS = 7;
const MAX_PEOPLE = 10;

const USER_ID_RE = /^\d{1,18}$/;
const INVITE_ID_RE = /^[a-f0-9]{16}$/;
const TOKEN_RE = /^kilninv_[A-Za-z0-9_-]{20,80}$/;

const hashToken = (token: string) =>
  new Bun.CryptoHasher("sha256").update(token).digest("hex");
const newInviteId = () =>
  Buffer.from(crypto.getRandomValues(new Uint8Array(8))).toString("hex");
const badInvite = () => err("This invite link is invalid or has expired", 404);

export const sharingRoutes: Record<string, Handler> = {
  "GET /db/:id/sharing": withAccess("manager", false, async (row) => {
    const members = await sql`
            SELECT m.user_id, u.username, u.avatar_url, m.role, m.created_at
            FROM database_members m
            JOIN users u ON u.id = m.user_id
            WHERE m.db_id = ${row.id}
            ORDER BY m.created_at
        `;
    const invites = await sql`
            SELECT i.id, i.created_at, i.expires_at, u.username AS created_by
            FROM database_invites i
            JOIN users u ON u.id = i.created_by
            WHERE i.db_id = ${row.id} AND i.expires_at > now()
            ORDER BY i.created_at DESC
        `;
    return Response.json({
      owner: { id: row.user_id, username: row.owner_username },
      members,
      invites,
    });
  }),

  "POST /db/:id/invites": withAccess(
    "manager",
    true,
    async (row, _req, user) => {
      await sql`DELETE FROM database_invites WHERE expires_at < now()`;

      const [{ people }] = await sql`
            SELECT (
                (SELECT count(*) FROM database_members WHERE db_id = ${row.id}) +
                (SELECT count(*) FROM database_invites WHERE db_id = ${row.id})
            )::int AS people
        `;
      if (people >= MAX_PEOPLE) {
        return err(
          `A database can be shared with up to ${MAX_PEOPLE} people, revoke an invite or remove someone first`,
          400,
        );
      }

      const token = `kilninv_${randomToken()}`;
      const id = newInviteId();
      const [invite] = await sql`
            INSERT INTO database_invites (id, token_hash, db_id, created_by, expires_at)
            VALUES (${id}, ${hashToken(token)}, ${row.id}, ${user.id},
                    now() + ${INVITE_TTL_DAYS} * interval '1 day')
            RETURNING expires_at
        `;

      announceDb("invite_created", row, { username: user.username });

      return Response.json(
        {
          invite: {
            id,
            url: `${env.FRONTEND_URL}/join/${token}`,
            expires_at: invite.expires_at,
          },
        },
        { status: 201 },
      );
    },
  ),

  "DELETE /db/:id/invites/:inviteId": withAccess(
    "manager",
    true,
    async (row, _req, user, ctx) => {
      const inviteId = ctx.params.inviteId ?? "";
      if (!INVITE_ID_RE.test(inviteId)) return err("Not found", 404);

      const [invite] = await sql`
            SELECT created_by FROM database_invites WHERE id = ${inviteId} AND db_id = ${row.id}
        `;
      if (!invite) return err("Not found", 404);

      if (
        row.access_role !== "owner" &&
        String(invite.created_by) !== String(user.id)
      ) {
        return err(
          "Only the owner or whoever made the invite can revoke it",
          403,
        );
      }

      await sql`DELETE FROM database_invites WHERE id = ${inviteId}`;
      return new Response(null, { status: 204 });
    },
  ),

  "PATCH /db/:id/members/:userId": withAccess(
    "owner",
    true,
    async (row, req, user, ctx) => {
      const userId = ctx.params.userId ?? "";
      if (!USER_ID_RE.test(userId)) return err("Not found", 404);

      const body = (await req.json().catch(() => null)) as {
        role?: unknown;
      } | null;
      if (body?.role !== "manager") {
        return err(
          "The only change available is promoting a member to manager",
          400,
        );
      }

      const [promoted] = await sql`
            UPDATE database_members SET role = 'manager'
            WHERE db_id = ${row.id} AND user_id = ${userId} AND role = 'member'
            RETURNING user_id
        `;
      if (!promoted) {
        const [existing] = await sql`
                SELECT 1 FROM database_members WHERE db_id = ${row.id} AND user_id = ${userId}
            `;
        return existing
          ? err(
              "They've already been promoted, promotion only happens once",
              409,
            )
          : err("Not found", 404);
      }

      const [member] =
        await sql`SELECT username FROM users WHERE id = ${userId}`;
      announceDb("member_promoted", row, { username: user.username }, [
        {
          name: "Member",
          value: `@${member?.username ?? userId}`,
          inline: true,
        },
      ]);

      return Response.json({ ok: true, role: "manager" });
    },
  ),

  "DELETE /db/:id/members/:userId": withAccess(
    "member",
    true,
    async (row, _req, user, ctx) => {
      const targetId =
        ctx.params.userId === "me"
          ? String(user.id)
          : (ctx.params.userId ?? "");
      if (!USER_ID_RE.test(targetId)) return err("Not found", 404);

      if (row.access_role !== "owner" && targetId !== String(user.id)) {
        return err("Only the owner can remove other people", 403);
      }

      const [target] =
        await sql`SELECT username FROM users WHERE id = ${targetId}`;
      const removed = await sql`
            DELETE FROM database_members WHERE db_id = ${row.id} AND user_id = ${targetId}
            RETURNING user_id
        `;
      if (removed.length === 0) return err("Not found", 404);

      const left = targetId === String(user.id);
      announceDb(
        left ? "member_left" : "member_removed",
        row,
        { username: user.username },
        left
          ? []
          : [
              {
                name: "Member",
                value: `@${target?.username ?? targetId}`,
                inline: true,
              },
            ],
      );

      return new Response(null, { status: 204 });
    },
  ),

  "GET /invites/:token": async (_req, _url, ctx) => {
    const token = ctx.params.token ?? "";
    if (!TOKEN_RE.test(token)) return badInvite();

    const [invite] = await sql`
            SELECT d.name AS database, d.type, u.username AS invited_by, i.expires_at
            FROM database_invites i
            JOIN databases d ON d.id = i.db_id
            JOIN users u ON u.id = i.created_by
            WHERE i.token_hash = ${hashToken(token)} AND i.expires_at > now()
        `;
    if (!invite) return badInvite();
    return Response.json({ invite });
  },

  "POST /invites/:token/accept": async (req, _url, ctx) => {
    const user = await authed(req, true);
    if (user instanceof Response) return user;

    const token = ctx.params.token ?? "";
    if (!TOKEN_RE.test(token)) return badInvite();
    const hash = hashToken(token);

    const [invite] = await sql`
            SELECT i.db_id, d.user_id AS owner_id, d.name, d.type, d.webhook_url
            FROM database_invites i
            JOIN databases d ON d.id = i.db_id
            WHERE i.token_hash = ${hash} AND i.expires_at > now()
        `;
    if (!invite) return badInvite();

    if (String(invite.owner_id) === String(user.id))
      return err("You already own this database", 400);
    const [existing] = await sql`
            SELECT 1 FROM database_members WHERE db_id = ${invite.db_id} AND user_id = ${user.id}
        `;
    if (existing) return err("You already have access to this database", 409);

    const [claimed] = await sql`
            DELETE FROM database_invites
            WHERE token_hash = ${hash} AND expires_at > now()
            RETURNING db_id
        `;
    if (!claimed) return badInvite();

    await sql`
            INSERT INTO database_members (db_id, user_id) VALUES (${claimed.db_id}, ${user.id})
            ON CONFLICT DO NOTHING
        `;

    announceDb(
      "member_joined",
      {
        id: claimed.db_id,
        name: invite.name,
        type: invite.type,
        webhook_url: invite.webhook_url,
      },
      { username: user.username },
    );

    return Response.json({ id: claimed.db_id });
  },
};
