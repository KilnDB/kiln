import { sql } from "../db";

export class OriginError extends Error {}

const MAX_ORIGINS = 10;
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);
const DB_ID_RE = /^[a-z0-9][a-z0-9-]{2,31}$/;

export function parseOrigin(input: unknown): string {
  if (typeof input !== "string")
    throw new OriginError(
      "Each website has to be text, like https://example.com",
    );

  const raw = input.trim().toLowerCase();
  if (raw.includes("*")) {
    throw new OriginError(
      `Wildcards aren't allowed (${input}), list each website separately`,
    );
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new OriginError(
      `"${input}" isn't a website address. Use something like https://example.com`,
    );
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new OriginError(`"${input}" has to start with https://`);
  }
  if (raw !== url.origin) {
    throw new OriginError(
      `"${input}" should be just the address, like ${url.origin} (no path, no trailing slash)`,
    );
  }

  const host = url.hostname;
  const local = LOCAL_HOSTS.has(host);
  if (url.protocol === "http:" && !local) {
    throw new OriginError(
      `"${input}" needs https://, http:// is only allowed for localhost`,
    );
  }
  if (
    !local &&
    (!host.includes(".") ||
      /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
      host.startsWith("["))
  ) {
    throw new OriginError(
      `"${input}" has to be a website name like example.com`,
    );
  }

  return url.origin;
}

export function parseOrigins(input: unknown): string[] {
  if (!Array.isArray(input)) throw new OriginError("Send a list of websites");
  const out = [...new Set(input.map(parseOrigin))];
  if (out.length > MAX_ORIGINS)
    throw new OriginError(`You can allow up to ${MAX_ORIGINS} websites`);
  return out;
}

export async function dbAllowsOrigin(
  dbId: string,
  origin: string,
  globallyAllowed: boolean,
): Promise<boolean> {
  if (!DB_ID_RE.test(dbId)) return false;
  const [row] =
    await sql`SELECT allowed_origins FROM databases WHERE id = ${dbId}`;
  if (!row) return false;
  const list: string[] = row.allowed_origins ?? [];
  return list.includes(origin) || (list.length === 0 && globallyAllowed);
}
