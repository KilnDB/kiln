import { resolve } from "node:path";

function required(name: string): string {
    const value = process.env[name];
    if (!value) throw new Error(`Missing required env var: ${name}`);
    return value;
}

function num(name: string, fallback: number): number {
    const raw = process.env[name];
    const n = Number(raw);
    return raw && Number.isFinite(n) ? n : fallback;
}

const PUBLIC_BASE = process.env.APPS_PUBLIC_BASE ?? "http://{slug}.localhost:4301";

const apiKey = required("RUNNER_API_KEY");
if (apiKey.length < 32) console.warn("RUNNER_API_KEY is short, use at least 32 characters");

export const env = {
    PORT: num("PORT", 4300),
    INGRESS_PORT: num("INGRESS_PORT", 4301),
    RUNNER_API_KEY: apiKey,
    APPS_PUBLIC_BASE: PUBLIC_BASE,
    APPS_DOMAIN: new URL(PUBLIC_BASE.replace("{slug}", "x")).hostname.replace(/^x\./, ""),
    APPS_NETWORK: process.env.APPS_NETWORK ?? "kiln-apps",
    RUNTIME: process.env.RUNNER_RUNTIME ?? "",
    DATA_DIR: process.env.DATA_DIR ?? resolve(import.meta.dir, "../../../storage/apps"),
    BUILD_TIMEOUT_MS: num("BUILD_TIMEOUT_MS", 10 * 60_000),
    MAX_REPO_MB: num("MAX_REPO_MB", 200),
    MAX_MEMORY_MB: num("MAX_MEMORY_MB", 2048),
    MAX_CPUS: num("MAX_CPUS", 2),
    API_URL: (process.env.API_URL ?? "http://localhost:4000").replace(/\/$/, ""),
};