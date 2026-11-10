import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { env } from "../env";

const key = () => Buffer.from(env.APP_SECRET_KEY, "base64");

export const secretsEnabled = () => key().length === 32;

export function encrypt(text: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key(), iv);
    const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

export function decrypt(blob: string): string {
    const buf = Buffer.from(blob, "base64");
    const decipher = createDecipheriv("aes-256-gcm", key(), buf.subarray(0, 12));
    decipher.setAuthTag(buf.subarray(12, 28));
    return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString("utf8");
}