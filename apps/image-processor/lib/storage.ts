import { S3Client } from "bun";
import { env } from "./env";

export const bucket = new S3Client({
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    bucket: env.R2_BUCKET,
    endpoint: env.R2_ENDPOINT,
    region: "auto",
});

export const keyFor = (kind: string, id: string, name: string) => `${kind}/${id}/${name}`;

export async function deletePrefix(prefix: string) {
    let token: string | undefined;
    do {
        const page = await bucket.list({ prefix, maxKeys: 1000, continuationToken: token });
        await Promise.all((page.contents ?? []).map((o) => bucket.delete(o.key)));
        token = page.isTruncated ? page.nextContinuationToken : undefined;
    } while (token);
}
