import { goto } from "$app/navigation";
import { API, clearUser, auth } from "./auth.svelte";

export type DbType =
  "postgres" | "redis" | "mongo" | "sqlite" | "mysql" | "clickhouse";

export type Db = {
  id: string;
  name: string;
  type: DbType;
  status: string;
  port: number;
  created_at: string;
  username?: string;
  password?: string;
  connection?: string;
  user_id?: string;
  owner?: string;
  role?: Role;
};

export type CodebergStatus = {
    enabled: boolean;
    connectUrl?: string;
    account?: string | null;
    connected?: boolean;
};

export type CodebergRepo = GithubRepo;

export type AccountInfo = {
    username: string;
    name: string | null;
    email: string | null;
    avatar_url: string | null;
    role: string | null;
    github_id: string;
    created_at: string;
    sessions: number;
    primary_provider: "github" | "codeberg";
    identities: { provider: "github" | "codeberg"; username: string; linked_at: string }[];
};

export type AdminUser = {
  id: string;
  username: string;
  name: string | null;
  avatar_url: string | null;
  role: string | null;
  created_at: string;
  database_count: number;
  image_count: number;
};

export type Role = "owner" | "manager" | "member";

export type Member = {
  user_id: string;
  username: string;
  avatar_url: string | null;
  role: "member" | "manager";
  created_at: string;
};

export type Invite = {
  id: string;
  created_by: string;
  created_at: string;
  expires_at: string;
};

export type Variant = {
  url: string;
  width: number;
  height: number;
  bytes: number;
};

export type CdnImage = {
  id: string;
  variants: Record<string, Variant>;
  created_at: string;
  name?: string | null;
  mime?: string | null;
  kind?: string | null;
};

export type AppStatus =
  "building" | "running" | "stopped" | "failed" | "none" | "unknown";

export type App = {
  id: string;
  name: string;
  slug: string;
  repo_url: string;
  repo_ref: string | null;
  created_at: string;
  status: AppStatus;
  url: string | null;
  error?: string | null;
  config?: {
    run?: { port?: number; command?: string[] };
    resources?: { memoryMb?: number; cpus?: number };
    build?: { image?: string; dockerfile?: string };
  } | null;
  exitCode?: number | null;
  github?: boolean;
  private?: boolean;
  auto_deploy?: boolean;
  commit?: { sha: string; subject: string } | null;
  needs_github?: boolean;
};

export type UsageInfo = {
  plan: string;
  limits: {
    databases: number | null;
    apps: number | null;
    cdn_bytes: number | null;
  };
  usage: { databases: number; apps: number; cdn_bytes: number };
};

export type MigrationSource = {
    provider: "railway";
    engine: "postgres" | "mysql" | "mongo" | "redis";
    version: string;
    size_bytes: number;
    items: number;
    items_label: string;
    next_name: string;
};

export type MigrationJob = {
    id: string;
    name: string;
    engine: string;
    status: "running" | "done" | "failed";
    phase: string;
    percent: number;
    detail: string | null;
    error: string | null;
    warnings: number;
    database_id: string | null;
};

export type ScopeInfo = { id: string; label: string; description: string };

export type ApiKeyInfo = {
    id: string;
    name: string;
    prefix: string;
    scopes: string[];
    created_at: string;
    last_used_at: string | null;
};

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public detail?: string,
  ) {
    super(message);
  }
}

export type GithubInstall = { id: string; account: string; type: string };

export type GithubStatus = {
  enabled: boolean;
  installUrl?: string;
  connectUrl?: string;
  appUrl?: string;
  connected?: boolean;
  installations?: GithubInstall[];
};

export type GithubRepo = {
  id: number;
  full_name: string;
  html_url: string;
  private: boolean;
  default_branch: string;
  pushed_at: string | null;
};

export type MetricsData = {
  range: string;
  step: number;
  times: number[];
  series: Record<string, (number | null)[]>;
  limits: { mem: number | null; cpu: number | null };
};

export type ActivityEntry = {
  id: string;
  kind: string;
  message: string;
  extra: string | null;
  link: string | null;
  actor: string | null;
  admin: boolean;
  created_at: string;
  read?: boolean;
};

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });

export function timeAgo(iso: string): string {
  const s = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 1000),
  );
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" });
}

type Options = Omit<RequestInit, "body"> & {
  json?: unknown;
  body?: BodyInit | null;
};

export async function api<T = any>(
  path: string,
  opts: Options = {},
): Promise<T> {
  const { json, ...init } = opts;
  const headers = new Headers(init.headers);
  let body = init.body;
  if (json !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(json);
  }

  const res = await fetch(`${API}${path}`, {
    ...init,
    headers,
    body,
    credentials: "include",
  });

  if (res.status === 401) {
    clearUser();
    await goto("/");
    throw new ApiError("Unauthorized", 401);
  }
  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => null);

  if (res.status === 403 && data?.tos_accepted === false && auth.user)
    auth.user.tos_accepted = false;

  if (!res.ok) {
    throw new ApiError(
      data?.error ?? `Request failed (${res.status})`,
      res.status,
      data?.detail,
    );
  }
  return data as T;
}

export function errMsg(e: unknown): string {
  if (e instanceof ApiError)
    return e.detail ? `${e.message}: ${e.detail}` : e.message;
  return "Something went wrong";
}

export function fmtDate(value: string | null | undefined): string {
  if (!value) return "never";
  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
