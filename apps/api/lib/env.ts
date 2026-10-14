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
    FRONTEND_URL: process.env.FRONTEND_URL ?? "http://localhost:4000/auth/me",
    isProd: process.env.NODE_ENV === "production",
    TRUST_PROXY: process.env.TRUST_PROXY === "true",
};