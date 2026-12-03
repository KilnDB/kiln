import type { Server, ServerWebSocket, WebSocketHandler } from "bun";
import { sql } from "../db";
import { getAuthUser } from "../auth/apikeys";
import { BannedError } from "../auth/roles";
import { ScopeError } from "../auth/scopes";
import { TosRequiredError } from "../auth/terms";
import { isGloballyAllowed, isPrimaryOrigin } from "../http";
import { getAccessibleDb, type AccessRow } from "./access";
import { DB_KEY_PREFIX, getDbByKey } from "./dbkeys";
import { ID_RE, err, queryDb } from "./dbops";

const MAX_FRAME = 64 * 1024;
const MAX_DATA = 32 * 1024;
const MAX_SUBS = 50;
const MAX_RETAINED = 100;
const MAX_PER_DB = 100;
const MAX_PER_IP = 50;
const MAX_TOTAL = 3000;
const MAX_INFLIGHT = 4;
const AUTH_MS = 10_000;
const RECHECK_MS = 5 * 60_000;
const ROW_TTL_MS = 5_000;
const CHANNEL_RE = /^[A-Za-z0-9_.:-]{1,64}$/;

type Bucket = { tokens: number; at: number; cap: number; rate: number };
const bucket = (cap: number, rate: number): Bucket => ({
  tokens: cap,
  at: Date.now(),
  cap,
  rate,
});

function take(b: Bucket): boolean {
  const now = Date.now();
  b.tokens = Math.min(b.cap, b.tokens + ((now - b.at) / 1000) * b.rate);
  b.at = now;
  if (b.tokens < 1) return false;
  b.tokens -= 1;
  return true;
}

export type WsData = {
  id: string;
  dbId: string;
  foreign: boolean;
  ip: string;
  access: AccessRow | null;
  accessAt: number;
  token: string | null;
  subs: Set<string>;
  msgs: Bucket;
  queries: Bucket;
  inflight: number;
  strikes: number;
  authTimer?: ReturnType<typeof setTimeout>;
  recheck?: ReturnType<typeof setInterval>;
};

type Ws = ServerWebSocket<WsData>;

const conns = new Map<string, Set<Ws>>();
const perIp = new Map<string, number>();
let total = 0;

const topic = (dbId: string, channel: string) => `kiln:${dbId}:${channel}`;
const send = (ws: Ws, value: unknown) => ws.send(JSON.stringify(value));
const shortId = () =>
  Buffer.from(crypto.getRandomValues(new Uint8Array(4))).toString("hex");

type AuthResult = { row: AccessRow } | { error: string };

async function authenticate(
  dbId: string,
  token: string,
  foreign: boolean,
): Promise<AuthResult> {
  try {
    if (token.startsWith(DB_KEY_PREFIX)) {
      const row = await getDbByKey(token, dbId);
      return row ? { row } : { error: "Invalid database key" };
    }

    if (token.startsWith("kiln_")) {
      if (foreign)
        return {
          error:
            "Websites have to use a database key (kilndb_...), not an account API key",
        };

      const user = await getAuthUser(
        new Request(`http://kiln.internal/db/${dbId}/ws`, {
          headers: { authorization: `Bearer ${token}` },
        }),
      );
      if (!user) return { error: "Invalid API key" };

      const row = await getAccessibleDb(dbId, user.id);
      return row ? { row } : { error: "Database not found" };
    }

    return {
      error: "Send a database key (kilndb_...) or an API key (kiln_...)",
    };
  } catch (e) {
    if (e instanceof ScopeError)
      return { error: `This API key doesn't have the ${e.scope} scope` };
    if (e instanceof BannedError) return { error: "This account is banned" };
    if (e instanceof TosRequiredError)
      return { error: "Accept the Terms in the dashboard first" };
    console.error(
      "[ws] checking a key failed:",
      e instanceof Error ? e.message : e,
    );
    return { error: "Couldn't check that key" };
  }
}

export async function upgradeDbSocket(
  req: Request,
  server: Server,
  ip: string,
  dbId: string,
): Promise<Response | undefined> {
  if (!ID_RE.test(dbId)) return err("Not found", 404);

  const [db] =
    await sql`SELECT allowed_origins FROM databases WHERE id = ${dbId}`;
  if (!db) return err("Not found", 404);

  const origin = req.headers.get("origin");
  const foreign = !!origin && !isPrimaryOrigin(origin);
  if (foreign) {
    const list: string[] = db.allowed_origins ?? [];
    const ok =
      list.includes(origin!) ||
      (list.length === 0 && isGloballyAllowed(origin!));
    if (!ok) return err("This website isn't allowed to use this database", 403);
  }

  if (
    total >= MAX_TOTAL ||
    (conns.get(dbId)?.size ?? 0) >= MAX_PER_DB ||
    (perIp.get(ip) ?? 0) >= MAX_PER_IP
  ) {
    return err("Too many connections, try again soon", 503);
  }

  const header = (req.headers.get("authorization") ?? "")
    .replace(/^Bearer\s+/i, "")
    .trim();
  let access: AccessRow | null = null;
  if (header) {
    const r = await authenticate(dbId, header, foreign);
    if ("error" in r) return err(r.error, 401);
    access = r.row;
  }

  const data: WsData = {
    id: shortId(),
    dbId,
    foreign,
    ip,
    access,
    accessAt: Date.now(),
    token: header || null,
    subs: new Set(),
    msgs: bucket(300, 150),
    queries: bucket(20, 10),
    inflight: 0,
    strikes: 0,
  };

  return server.upgrade(req, { data })
    ? undefined
    : err("Expected a WebSocket connection", 426);
}

type Kept = { data: unknown; from: string; ts: number };

const kept = new Map<string, Map<string, Kept>>();
const loaded = new Set<string>();
const dirty = new Map<string, Set<string>>();

async function load(dbId: string) {
  if (loaded.has(dbId)) return;
  const rows =
    await sql`SELECT channel, data FROM ws_retained WHERE db_id = ${dbId}`;
  const map = kept.get(dbId) ?? new Map<string, Kept>();
  for (const r of rows as { channel: string; data: string }[]) {
    if (map.has(r.channel)) continue;
    try {
      map.set(r.channel, JSON.parse(r.data) as Kept);
    } catch {}
  }
  kept.set(dbId, map);
  loaded.add(dbId);
}

async function getKept(dbId: string, channel: string): Promise<Kept | null> {
  await load(dbId);
  return kept.get(dbId)?.get(channel) ?? null;
}

async function setKept(
  dbId: string,
  channel: string,
  value: Kept | null,
): Promise<boolean> {
  await load(dbId);
  const map = kept.get(dbId)!;

  if (value && !map.has(channel) && map.size >= MAX_RETAINED) return false;
  if (value) map.set(channel, value);
  else map.delete(channel);

  if (!dirty.has(dbId)) dirty.set(dbId, new Set());
  dirty.get(dbId)!.add(channel);
  return true;
}

async function flush() {
  for (const [dbId, channels] of [...dirty]) {
    dirty.delete(dbId);
    for (const channel of channels) {
      const value = kept.get(dbId)?.get(channel);
      try {
        if (value) {
          await sql`
                        INSERT INTO ws_retained (db_id, channel, data)
                        VALUES (${dbId}, ${channel}, ${JSON.stringify(value)})
                        ON CONFLICT (db_id, channel) DO UPDATE SET data = EXCLUDED.data, updated_at = now()
                    `;
        } else {
          await sql`DELETE FROM ws_retained WHERE db_id = ${dbId} AND channel = ${channel}`;
        }
      } catch (e) {
        console.error(
          "[ws] saving a message failed:",
          e instanceof Error ? e.message : e,
        );
      }
    }
  }
}

const flusher = setInterval(() => void flush(), 2000);
(flusher as { unref?: () => void }).unref?.();

function register(ws: Ws) {
  const d = ws.data;
  if (!conns.has(d.dbId)) conns.set(d.dbId, new Set());
  conns.get(d.dbId)!.add(ws);
  perIp.set(d.ip, (perIp.get(d.ip) ?? 0) + 1);
  total++;
}

function unregister(ws: Ws) {
  const d = ws.data;
  const set = conns.get(d.dbId);
  if (set?.delete(ws)) {
    total = Math.max(0, total - 1);
    const n = (perIp.get(d.ip) ?? 1) - 1;
    if (n <= 0) perIp.delete(d.ip);
    else perIp.set(d.ip, n);

    if (set.size === 0) {
      conns.delete(d.dbId);
      if (!dirty.has(d.dbId)) {
        kept.delete(d.dbId);
        loaded.delete(d.dbId);
      }
    }
  }
}

const fail = (ws: Ws, error: string, extra: Record<string, unknown> = {}) =>
  send(ws, { type: "error", error, ...extra });

function reject(ws: Ws, error: string) {
  fail(ws, error);
  ws.close(4401, error.slice(0, 120));
}

function ready(ws: Ws, row: AccessRow, token: string | null) {
  const d = ws.data;
  d.access = row;
  d.accessAt = Date.now();
  d.token = token;
  if (d.authTimer) clearTimeout(d.authTimer);

  if (token) {
    d.recheck = setInterval(async () => {
      const r = await authenticate(d.dbId, token, d.foreign);
      if ("error" in r) reject(ws, "This key doesn't work anymore");
      else {
        d.access = r.row;
        d.accessAt = Date.now();
      }
    }, RECHECK_MS);
  }

  send(ws, {
    type: "ready",
    id: d.id,
    database: {
      id: row.id,
      name: row.name,
      type: row.type,
      status: row.status,
    },
    role: row.access_role,
    limits: {
      maxData: MAX_DATA,
      maxChannels: MAX_SUBS,
      maxRetained: MAX_RETAINED,
    },
  });
}

async function currentRow(d: WsData): Promise<AccessRow | null> {
  if (d.access && Date.now() - d.accessAt < ROW_TTL_MS) return d.access;
  if (!d.token) return d.access;
  const r = await authenticate(d.dbId, d.token, d.foreign);
  if ("error" in r) return null;
  d.access = r.row;
  d.accessAt = Date.now();
  return r.row;
}

async function runQueryMessage(ws: Ws, msg: Record<string, unknown>) {
  const d = ws.data;
  const id =
    typeof msg.id === "string" || typeof msg.id === "number" ? msg.id : null;

  if (d.inflight >= MAX_INFLIGHT)
    return fail(ws, "Too many queries running at once", { id });
  if (!take(d.queries)) return fail(ws, "Too many queries, slow down", { id });

  d.inflight++;
  try {
    const row = await currentRow(d);
    if (!row) return reject(ws, "This key doesn't work anymore");

    const res = await queryDb(row, msg.body);
    const body = (await res.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    send(ws, {
      type: res.ok ? "result" : "error",
      id,
      status: res.status,
      ...body,
    });
  } catch (e) {
    console.error("[ws] query failed:", e instanceof Error ? e.message : e);
    fail(ws, "The query failed", { id });
  } finally {
    d.inflight--;
  }
}

async function handle(ws: Ws, msg: Record<string, unknown>) {
  const d = ws.data;
  const channel = typeof msg.channel === "string" ? msg.channel : "";

  switch (msg.type) {
    case "subscribe": {
      if (!CHANNEL_RE.test(channel))
        return fail(ws, "Channel names are 1-64 letters, numbers and _ . : -");
      if (!d.subs.has(channel) && d.subs.size >= MAX_SUBS)
        return fail(ws, `You can listen to ${MAX_SUBS} channels at once`);

      ws.subscribe(topic(d.dbId, channel));
      d.subs.add(channel);
      send(ws, { type: "subscribed", channel });

      if (msg.replay === true) {
        const saved = await getKept(d.dbId, channel);
        if (saved)
          send(ws, {
            type: "message",
            channel,
            data: saved.data,
            from: saved.from,
            ts: saved.ts,
            retained: true,
          });
      }
      return;
    }

    case "unsubscribe": {
      ws.unsubscribe(topic(d.dbId, channel));
      d.subs.delete(channel);
      return send(ws, { type: "unsubscribed", channel });
    }

    case "publish": {
      if (!CHANNEL_RE.test(channel))
        return fail(ws, "Channel names are 1-64 letters, numbers and _ . : -");

      const data = msg.data === undefined ? null : msg.data;
      const ts = Date.now();
      const frame = JSON.stringify({
        type: "message",
        channel,
        data,
        from: d.id,
        ts,
      });
      if (frame.length > MAX_DATA)
        return fail(ws, `A message can be up to ${MAX_DATA} bytes`);

      ws.publish(
        topic(d.dbId, channel),
        frame,
      ); /* everyone listening except you */

      if (msg.retain === true) {
        const saved = await setKept(
          d.dbId,
          channel,
          data === null ? null : { data, from: d.id, ts },
        );
        if (!saved)
          return fail(ws, `A database can save ${MAX_RETAINED} channels`);
      }
      if (msg.ack === true) send(ws, { type: "published", channel });
      return;
    }

    case "query":
      return runQueryMessage(ws, msg);

    default:
      return fail(ws, "Unknown message type");
  }
}

export const dbSocketHandlers: WebSocketHandler<WsData> = {
  maxPayloadLength: MAX_FRAME,
  idleTimeout: 120,
  backpressureLimit: 1024 * 1024,
  closeOnBackpressureLimit: true,

  open(ws) {
    register(ws);
    const d = ws.data;

    if (d.access) {
      ready(ws, d.access, d.token);
      return;
    }
    send(ws, { type: "hello", need: "auth" });
    d.authTimer = setTimeout(() => {
      if (!d.access) ws.close(4401, "Send an auth message first");
    }, AUTH_MS);
  },

  async message(ws, raw) {
    const d = ws.data;
    if (typeof raw !== "string") return fail(ws, "Send JSON as text");

    if (!take(d.msgs)) {
      fail(ws, "Too many messages, slow down");
      if (++d.strikes >= 20) ws.close(4429, "Too many messages");
      return;
    }

    let msg: Record<string, unknown>;
    try {
      const parsed = JSON.parse(raw);
      if (
        !parsed ||
        typeof parsed !== "object" ||
        typeof parsed.type !== "string"
      )
        throw new Error();
      msg = parsed;
    } catch {
      return fail(ws, 'Send JSON like {"type":"ping"}');
    }

    if (msg.type === "ping") return send(ws, { type: "pong" });

    if (!d.access) {
      if (msg.type !== "auth" || typeof msg.key !== "string")
        return fail(ws, "Send an auth message first");
      const r = await authenticate(d.dbId, msg.key.trim(), d.foreign);
      if ("error" in r) return reject(ws, r.error);
      return ready(ws, r.row, msg.key.trim());
    }

    if (msg.type === "auth") return fail(ws, "Already logged in");
    await handle(ws, msg);
  },

  close(ws) {
    const d = ws.data;
    if (d.authTimer) clearTimeout(d.authTimer);
    if (d.recheck) clearInterval(d.recheck);
    unregister(ws);
  },
};

export function closeDatabaseSockets(dbId: string, reason: string) {
  for (const ws of [...(conns.get(dbId) ?? [])]) ws.close(4410, reason);
}
