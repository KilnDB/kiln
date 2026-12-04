import { sql } from "../db";

export const RETENTION_DAYS = 365;

export type Target = {
  type: "database" | "app" | "file";
  id: string;
  name?: string | null;
};

export type ActivityInput = {
  userId: string;
  kind: string;
  target?: Target;
  actor?: string | null;
  detail?: Record<string, unknown>;
  notify?: boolean;
};

export function logActivity(input: ActivityInput) {
  void (async () => {
    try {
      await sql`
                INSERT INTO activity_log (user_id, kind, target_type, target_id, target_name, actor, detail, notify)
                VALUES (${input.userId}, ${input.kind}, ${input.target?.type ?? null}, ${input.target?.id ?? null},
                        ${input.target?.name ?? null}, ${input.actor ?? null},
                        ${input.detail ? JSON.stringify(input.detail) : null}::text::jsonb,
                        ${input.notify ?? false})
            `;
    } catch (e) {
      console.error("Couldn't write the activity log:", e);
    }
  })();
}

export async function pruneActivity() {
  try {
    await sql`DELETE FROM activity_log WHERE created_at < now() - ${RETENTION_DAYS} * interval '1 day'`;
  } catch (e) {
    console.error("Couldn't prune the activity log:", e);
  }
}

const BROWSERS: [string, RegExp][] = [
  ["Edge", /\bEdg(?:e|A|iOS)?\/(\d+)/],
  ["Opera", /\bOPR\/(\d+)/],
  ["Firefox", /\b(?:Firefox|FxiOS)\/(\d+)/],
  ["Chrome", /\b(?:Chrome|CriOS)\/(\d+)/],
  ["Safari", /\bVersion\/(\d+)[\d.]*.*Safari\//],
  ["curl", /^curl\/([\d.]+)/],
  ["Bun", /^Bun\/([\d.]+)/],
];

const SYSTEMS: [string, RegExp][] = [
  ["Windows", /Windows NT/],
  ["Android", /Android/],
  ["iOS", /iPhone|iPad|iPod/],
  ["macOS", /Mac OS X|Macintosh/],
  ["ChromeOS", /CrOS/],
  ["Linux", /Linux|X11/],
];

export function describeAgent(header: string | null) {
  const ua = (header ?? "").slice(0, 300);

  let browser = "Unknown browser";
  for (const [name, re] of BROWSERS) {
    const m = re.exec(ua);
    if (m) {
      browser = `${name} ${m[1]}`;
      break;
    }
  }

  const os = SYSTEMS.find(([, re]) => re.test(ua))?.[0] ?? "Unknown system";
  return { browser, os, ua };
}

export type ActivityRow = {
  id: string;
  kind: string;
  target_type: string | null;
  target_id: string | null;
  target_name: string | null;
  actor: string | null;
  detail: any;
  created_at: Date;
  read_at?: Date | null;
};

function size(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

export function describe(r: ActivityRow): {
  message: string;
  extra: string | null;
  link: string | null;
} {
  const d = (r.detail ?? {}) as Record<string, any>;
  const name = `"${r.target_name ?? "unnamed"}"`;
  const db = r.target_id
    ? `/dashboard/databases/${r.target_id}`
    : "/dashboard/databases";
  const app = r.target_id
    ? `/dashboard/apps/${r.target_id}`
    : "/dashboard/apps";

  const changes = Array.isArray(d.changes)
    ? d.changes.map((c: any) => `${c.name}: ${c.value}`).join("; ")
    : null;

  switch (r.kind) {
    case "login":
      return {
        message: `Signed in from ${d.browser ?? "an unknown browser"} on ${d.os ?? "an unknown system"}`,
        extra: d.ua ? String(d.ua).slice(0, 160) : null,
        link: "/dashboard/activity?category=logins",
      };
    case "identity.linked":
      return {
        message: `Connected ${d.provider === "codeberg" ? "Codeberg" : "GitHub"} to your account`,
        extra: null,
        link: "/settings/account",
      };
    case "identity.unlinked":
      return {
        message: `Disconnected ${d.provider === "codeberg" ? "Codeberg" : "GitHub"}`,
        extra: null,
        link: "/settings/account",
      };
    case "account.merged":
      return {
        message: `@${d.from} was merged into your account`,
        extra: null,
        link: "/dashboard",
      };
    case "apikey.created":
      return {
        message: `API key "${d.key ?? "unnamed"}" created`,
        extra: Array.isArray(d.scopes) ? d.scopes.join(", ") : null,
        link: "/dashboard/api-key",
      };
    case "apikey.revoked":
      return {
        message: `API key "${d.key ?? "unnamed"}" revoked`,
        extra: null,
        link: "/dashboard/api-key",
      };
    case "signout_all":
      return {
        message: "Signed out of every device",
        extra: null,
        link: "/dashboard/activity",
      };
    case "db.created":
      return { message: `Database ${name} was created`, extra: null, link: db };
    case "db.edited":
      return {
        message: `Database ${name} was updated`,
        extra: changes,
        link: db,
      };
    case "db.deleted":
      return {
        message: `Database ${name} was deleted`,
        extra: null,
        link: "/dashboard/databases",
      };
    case "db.started":
      return { message: `Database ${name} was started`, extra: null, link: db };
    case "db.paused":
      return { message: `Database ${name} was paused`, extra: null, link: db };
    case "db.restarted":
      return {
        message: `Database ${name} was restarted`,
        extra: null,
        link: db,
      };
    case "db.invite_created":
      return {
        message: `Invite link created for ${name}`,
        extra: null,
        link: db,
      };
    case "db.member_joined":
      return { message: `Someone joined ${name}`, extra: null, link: db };
    case "db.member_promoted":
      return {
        message: `A member of ${name} was promoted to manager`,
        extra: changes,
        link: db,
      };
    case "db.member_removed":
      return {
        message: `A member was removed from ${name}`,
        extra: changes,
        link: db,
      };
    case "db.member_left":
      return { message: `Someone left ${name}`, extra: null, link: db };
    case "db.key_created":
      return {
        message: `Database key "${d.key ?? "unnamed"}" created for ${name}`,
        extra: null,
        link: db,
      };
    case "db.key_revoked":
      return {
        message: `Database key "${d.key ?? "unnamed"}" revoked for ${name}`,
        extra: null,
        link: db,
      };
    case "db.migrated":
      return {
        message: `Database ${name} was migrated from Railway`,
        extra: d.engine ?? null,
        link: db,
      };

    case "app.created":
      return {
        message: `App ${name} was created`,
        extra: d.repo ?? null,
        link: app,
      };
    case "app.deploy_started":
      return {
        message: `Deploy started for ${name}`,
        extra: d.trigger === "push" ? "Triggered by a push to GitHub" : null,
        link: app,
      };
    case "app.deployed":
      return {
        message: `${name} was deployed`,
        extra: d.commit?.sha
          ? `${String(d.commit.sha).slice(0, 7)} ${d.commit.subject ?? ""}`.trim()
          : null,
        link: app,
      };
    case "app.failed":
      return {
        message: `Deploy of ${name} failed`,
        extra: d.error ?? null,
        link: app,
      };
    case "app.started":
      return { message: `App ${name} was started`, extra: null, link: app };
    case "app.stopped":
      return { message: `App ${name} was stopped`, extra: null, link: app };
    case "app.restarted":
      return { message: `App ${name} was restarted`, extra: null, link: app };
    case "app.deleted":
      return {
        message: `App ${name} was deleted`,
        extra: null,
        link: "/dashboard/apps",
      };
    case "app.autodeploy":
      return {
        message: `Auto-deploy turned ${d.on ? "on" : "off"} for ${name}`,
        extra: null,
        link: app,
      };
    case "app.env_changed": {
      const parts = [
        Array.isArray(d.set) && d.set.length ? `Set: ${d.set.join(", ")}` : "",
        Array.isArray(d.removed) && d.removed.length
          ? `Removed: ${d.removed.join(", ")}`
          : "",
      ].filter(Boolean);
      return {
        message: `Environment variables changed for ${name}`,
        extra: parts.join("; ") || null,
        link: app,
      };
    }

    case "upload.created":
      return {
        message: `File ${name} was uploaded`,
        extra:
          [d.kind, typeof d.bytes === "number" ? size(d.bytes) : ""]
            .filter(Boolean)
            .join(", ") || null,
        link: "/dashboard/cdn",
      };
    case "upload.deleted":
      return {
        message: `File ${name} was deleted`,
        extra: null,
        link: "/dashboard/cdn",
      };
    case "referral.joined":
      return {
        message: `@${d.username} joined through your referral link`,
        extra: null,
        link: "/dashboard/referrals",
      };

    default:
      return { message: r.kind, extra: null, link: null };
  }
}

export const viewEntry = (r: ActivityRow) => ({
  id: String(r.id),
  kind: r.kind,
  ...describe(r),
  actor: r.actor,
  admin: !!(r.detail as any)?.admin,
  created_at: r.created_at,
  ...(r.read_at !== undefined ? { read: r.read_at !== null } : {}),
});
