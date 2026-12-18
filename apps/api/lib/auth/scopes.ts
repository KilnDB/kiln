export const SCOPES = [
  {
    id: "user:dbs",
    label: "Databases",
    description: "Create, manage, share and query your databases",
  },
  {
    id: "user:apps",
    label: "Apps",
    description:
      "Create, deploy and manage your apps, their settings and domains",
  },
  {
    id: "user:cdn",
    label: "CDN",
    description: "Upload, list and delete your CDN files",
  },
  {
    id: "user:ingests",
    label: "Streaming",
    description:
      "Stream live to your Kiln ingest, the key works as your stream key",
  },
] as const;

export type Scope = (typeof SCOPES)[number]["id"];

export const SCOPE_IDS: Scope[] = SCOPES.map((s) => s.id);

export const isScope = (v: unknown): v is Scope =>
  typeof v === "string" && (SCOPE_IDS as string[]).includes(v);

export const parseScopes = (raw: unknown): Scope[] =>
  String(raw ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(isScope);

export function scopeForPath(path: string): Scope | null {
  const first = path.split("/")[1] ?? "";
  if (first === "db" || first === "invites" || first === "migrations")
    return "user:dbs";
  if (first === "apps" || first === "github" || first === "codeberg")
    return "user:apps";
  if (first === "images") return "user:cdn";
  if (first === "ingest") return "user:ingests";
  return null;
}

export class ScopeError extends Error {
  constructor(public scope: Scope) {
    super(`Missing scope ${scope}`);
  }
}

export const scopeResponse = (scope: Scope) =>
  Response.json(
    { error: `This API key doesn't have the ${scope} scope`, scope },
    { status: 403 },
  );
