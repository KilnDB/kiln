import { resolve } from "node:path";

function required(name: string): string {
    const value = process.env[name];
    if (!value) throw new Error(`Missing required env var: ${name}`);
    return value;
}

export const env = {
    PORT: Number(process.env.PORT ?? 4100),
    PROCESSOR_API_KEY: required("PROCESSOR_API_KEY"),
    CDN_URL: (process.env.CDN_URL ?? "https://cdn.kilndb.com").replace(/\/$/, ""),
    MAX_UPLOAD_BYTES: Number(process.env.MAX_UPLOAD_BYTES ?? 10 * 1024 * 1024),
    MAX_FILE_BYTES: Number(process.env.MAX_FILE_BYTES ?? 100 * 1024 * 1024),
    STORAGE_DIR:
        process.env.STORAGE_DIR ?? resolve(import.meta.dir, "../../../storage/images"),
};