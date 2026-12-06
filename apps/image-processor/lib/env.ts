function required(name: string): string {
    const value = process.env[name];
    if (!value) throw new Error(`Missing required env var: ${name}`);
    return value;
}

const endpoint = process.env.R2_ENDPOINT || `https://${required("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com`;

export const env = {
    PORT: Number(process.env.PORT ?? 4100),
    PROCESSOR_API_KEY: required("PROCESSOR_API_KEY"),
    CDN_URL: (process.env.CDN_URL ?? "http://localhost:4200").replace(/\/$/, ""),
    MAX_UPLOAD_BYTES: Number(process.env.MAX_UPLOAD_BYTES ?? 10 * 1024 * 1024),
    MAX_FILE_BYTES: Number(process.env.MAX_FILE_BYTES ?? 100 * 1024 * 1024),
    R2_ENDPOINT: endpoint,
    R2_ACCESS_KEY_ID: required("R2_ACCESS_KEY_ID"),
    R2_SECRET_ACCESS_KEY: required("R2_SECRET_ACCESS_KEY"),
    R2_BUCKET: required("R2_BUCKET"),
};
