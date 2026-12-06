function required(name: string): string {
    const value = process.env[name];
    if (!value) throw new Error(`Missing ${name} in .env`);
    return value;
}

const endpoint = process.env.R2_ENDPOINT || `https://${required("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com`;

export const env = {
    PORT: Number(process.env.PORT ?? 4200),
    R2_ENDPOINT: endpoint,
    R2_ACCESS_KEY_ID: required("R2_ACCESS_KEY_ID"),
    R2_SECRET_ACCESS_KEY: required("R2_SECRET_ACCESS_KEY"),
    R2_BUCKET: required("R2_BUCKET"),
};
