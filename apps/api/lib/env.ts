function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
}

export const env = {
  DATABASE_URL: required("DATABASE_URL"),
  GITHUB_CLIENT_ID: required("GITHUB_CLIENT_ID"),
  GITHUB_CLIENT_SECRET: required("GITHUB_CLIENT_SECRET"),
  GITHUB_REDIRECT_URI:
    process.env.GITHUB_REDIRECT_URI ??
    "http://localhost:4000/auth/github/callback",
  FRONTEND_URL: process.env.FRONTEND_URL ?? "http://localhost:3000",
  PROCESSOR_URL: (process.env.PROCESSOR_URL ?? "http://localhost:4100").replace(
    /\/$/,
    "",
  ),
  PROCESSOR_API_KEY: required("PROCESSOR_API_KEY"),
  MAX_UPLOAD_BYTES: Number(process.env.MAX_UPLOAD_BYTES ?? 100 * 1024 * 1024),
  DB_PUBLIC_HOST: process.env.DB_PUBLIC_HOST ?? "localhost",
  DB_INTERNAL_HOST: process.env.DB_INTERNAL_HOST ?? "127.0.0.1",
  isProd: process.env.NODE_ENV === "production",
  TRUST_PROXY: process.env.TRUST_PROXY === "true",
  RUNNER_URL: (process.env.RUNNER_URL ?? "http://localhost:4300").replace(
    /\/$/,
    "",
  ),
  RUNNER_API_KEY: process.env.RUNNER_API_KEY ?? "",
  APP_SECRET_KEY: process.env.APP_SECRET_KEY ?? "",
  GITHUB_WEBHOOK_SECRET: process.env.GITHUB_WEBHOOK_SECRET ?? "",
  GITHUB_WEBHOOK_URL: process.env.GITHUB_WEBHOOK_URL ?? "",
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS ?? "https://dev.kilndb.com",
  CLOUDFLARE_API_TOKEN: process.env.CLOUDFLARE_API_TOKEN ?? "",
  CLOUDFLARE_ZONE_ID: process.env.CLOUDFLARE_ZONE_ID ?? "",
  APPS_DOMAIN: (process.env.APPS_DOMAIN ?? "").toLowerCase(),
  MAX_CUSTOM_HOSTNAMES: Number(
    process.env.MAX_CUSTOM_HOSTNAMES ?? 100,
  ) /* stays inside Cloudflare's free 100 */,
  GITHUB_APP_ID: process.env.GITHUB_APP_ID ?? "",
  GITHUB_APP_SLUG: process.env.GITHUB_APP_SLUG ?? "",
  GITHUB_APP_CLIENT_ID: process.env.GITHUB_APP_CLIENT_ID ?? "",
  GITHUB_APP_CLIENT_SECRET: process.env.GITHUB_APP_CLIENT_SECRET ?? "",
  GITHUB_APP_PRIVATE_KEY: (process.env.GITHUB_APP_PRIVATE_KEY ?? "").replace(
    /\\n/g,
    "\n",
  ),
  MAX_MIGRATION_BYTES: Number(
    process.env.MAX_MIGRATION_BYTES ?? 5 * 1024 ** 3,
  ) /* 5gb per migration */,
  CODEBERG_CLIENT_ID: process.env.CODEBERG_CLIENT_ID ?? "",
  CODEBERG_CLIENT_SECRET: process.env.CODEBERG_CLIENT_SECRET ?? "",
  CODEBERG_REDIRECT_URI:
    process.env.CODEBERG_REDIRECT_URI ??
    "http://localhost:4000/auth/codeberg/callback",
  CODEBERG_URL: (process.env.CODEBERG_URL ?? "https://codeberg.org").replace(
    /\/$/,
    "",
  ),
  RESEND_API_KEY: process.env.RESEND_API_KEY ?? "",
  EMAIL_FROM: process.env.EMAIL_FROM ?? "Kiln <hello@kilndb.com>",
  EMAIL_REPLY_TO: process.env.EMAIL_REPLY_TO ?? "",
  EMAIL_DEV_TO: process.env.EMAIL_DEV_TO ?? "",
  EMAIL_ASSET_URL: process.env.EMAIL_ASSET_URL ?? "",
  MEDIA_URL: (process.env.MEDIA_URL ?? "https://media.kilndb.com").replace(
    /\/$/,
    "",
  ),
};
