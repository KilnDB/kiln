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
    PROCESSOR_URL: (process.env.PROCESSOR_URL ?? "http://localhost:4100").replace(/\/$/, ""),
    PROCESSOR_API_KEY: required("PROCESSOR_API_KEY"),
    MAX_UPLOAD_BYTES: Number(process.env.MAX_UPLOAD_BYTES ?? 100 * 1024 * 1024),
    DB_PUBLIC_HOST: process.env.DB_PUBLIC_HOST ?? "localhost",
    DB_INTERNAL_HOST: process.env.DB_INTERNAL_HOST ?? "127.0.0.1",
    isProd: process.env.NODE_ENV === "production",
    TRUST_PROXY: process.env.TRUST_PROXY === "true",
};