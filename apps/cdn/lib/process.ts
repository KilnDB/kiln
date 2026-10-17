import sharp from "sharp";
import type { Metadata } from "sharp";
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { env } from "./env";

const VARIANTS = { thumb: 200, medium: 800, large: 1600 } as const;

const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp", "gif", "avif", "svg"]);
const MAX_INPUT_PIXELS = 50_000_000;

export const FILE_KINDS = new Set(["video", "audio", "document", "font", "archive"]);
const FILE_EXTS = new Set([
    "mp4", "webm", "mov",
    "mp3", "wav", "ogg", "m4a", "flac",
    "pdf", "txt", "csv", "json", "md",
    "woff", "woff2", "ttf", "otf",
    "zip",
]);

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
    let meta: Metadata;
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

function safeName(raw: string): string | null {
    const base = raw.split(/[\\/]/).pop() ?? "";
    const dot = base.lastIndexOf(".");
    if (dot < 0) return null;

    const ext = base.slice(dot + 1).toLowerCase();
    if (!FILE_EXTS.has(ext)) return null;

    const stem =
        base
            .slice(0, dot)
            .normalize("NFKD")
            .replace(/[^A-Za-z0-9._-]+/g, "-")
            .replace(/^[-._]+|[-._]+$/g, "")
            .slice(0, 80) || "file";

    return `${stem}.${ext}`;
}

export async function storeFile(file: File): Promise<ProcessedImage> {
    const name = safeName(file.name);
    if (!name) throw new ImageRejectedError("That file type isn't allowed", 415);

    const id = crypto.randomUUID().replaceAll("-", "");
    const dir = join(env.STORAGE_DIR, id);
    await mkdir(dir, { recursive: true });

    try {
        await Bun.write(join(dir, name), file);
    } catch (err) {
        await rm(dir, { recursive: true, force: true });
        throw err;
    }

    return {
        id,
        variants: {
            original: {
                url: `${env.CDN_URL}/files/${id}/${name}`,
                width: 0,
                height: 0,
                bytes: file.size,
            },
        },
    };
}

export async function deleteImage(id: string): Promise<void> {
    if (!/^[a-f0-9]{32}$/.test(id)) throw new Error("Invalid image id");
    await rm(join(env.STORAGE_DIR, id), { recursive: true, force: true });
}