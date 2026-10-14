import sharp from "sharp";
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { env } from "./env";

const VARIANTS = { thumb: 200, medium: 800, large: 1600 } as const;

const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp", "gif", "avif", "svg"]);
const MAX_INPUT_PIXELS = 50_000_000;

export class ImageRejectedError extends Error {
    constructor(
        message: string,
        public status: 413 | 415,
    ) {
        super(message);
    }
}

export type ProcessedImage = {
    id: string;
    variants: Record<
        string,
        { url: string; width: number; height: number; bytes: number }
    >;
};

export async function processImage(input: Buffer): Promise<ProcessedImage> {
    let meta: sharp.Metadata;
    try {
        meta = await sharp(input).metadata();
    } catch {
        throw new ImageRejectedError("File is not a valid image", 415);
    }

    if (!meta.format || !ALLOWED_FORMATS.has(meta.format)) {
        throw new ImageRejectedError(`Unsupported image format: ${meta.format}`, 415);
    }
    if ((meta.width ?? 0) * (meta.height ?? 0) > MAX_INPUT_PIXELS) {
        throw new ImageRejectedError("Image dimensions are too large", 413);
    }

    const id = crypto.randomUUID().replaceAll("-", "");
    const dir = join(env.STORAGE_DIR, id);
    await mkdir(dir, { recursive: true });

    try {
        const base = sharp(input, {
            limitInputPixels: MAX_INPUT_PIXELS,
            ...(meta.format === "svg" ? { density: 300 } : {}),
        }).rotate();

        const entries = await Promise.all(
            Object.entries(VARIANTS).map(async ([name, width]) => {
                const info = await base
                    .clone()
                    .resize({ width, withoutEnlargement: true })
                    .webp({ quality: 80 })
                    .toFile(join(dir, `${name}.webp`));

                return [
                    name,
                    {
                        url: `${env.CDN_URL}/images/${id}/${name}.webp`,
                        width: info.width,
                        height: info.height,
                        bytes: info.size,
                    },
                ] as const;
            }),
        );

        return { id, variants: Object.fromEntries(entries) };
    } catch (err) {
        await rm(dir, { recursive: true, force: true });
        throw err;
    }
}

export async function deleteImage(id: string): Promise<void> {
    if (!/^[a-f0-9]{32}$/.test(id)) throw new Error("Invalid image id");
    await rm(join(env.STORAGE_DIR, id), { recursive: true, force: true });
}