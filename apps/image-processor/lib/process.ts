import sharp from "sharp";
import { env } from "./env";
import { bucket, deletePrefix, keyFor } from "./storage";

const VARIANTS = { thumb: 200, medium: 800, large: 1600 } as const;
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp", "gif", "avif", "svg"]);
const MAX_INPUT_PIXELS = 50_000_000;

export const KINDS = ["image", "video", "audio", "document", "font", "archive"] as const;
export type Kind = (typeof KINDS)[number];

export const FILE_TYPES: Record<string, { kind: Exclude<Kind, "image">; mime: string }> = {
    mp4: { kind: "video", mime: "video/mp4" },
    webm: { kind: "video", mime: "video/webm" },
    mov: { kind: "video", mime: "video/quicktime" },
    mp3: { kind: "audio", mime: "audio/mpeg" },
    wav: { kind: "audio", mime: "audio/wav" },
    ogg: { kind: "audio", mime: "audio/ogg" },
    m4a: { kind: "audio", mime: "audio/mp4" },
    flac: { kind: "audio", mime: "audio/flac" },
    pdf: { kind: "document", mime: "application/pdf" },
    txt: { kind: "document", mime: "text/plain" },
    csv: { kind: "document", mime: "text/csv" },
    json: { kind: "document", mime: "application/json" },
    md: { kind: "document", mime: "text/markdown" },
    woff: { kind: "font", mime: "font/woff" },
    woff2: { kind: "font", mime: "font/woff2" },
    ttf: { kind: "font", mime: "font/ttf" },
    otf: { kind: "font", mime: "font/otf" },
    zip: { kind: "archive", mime: "application/zip" },
};

export const FILE_KINDS = new Set<string>(["video", "audio", "document", "font", "archive"]);

export class ImageRejectedError extends Error {
    constructor(
        message: string,
        public status: number,
    ) {
        super(message);
    }
}

export type Variant = { url: string; width: number; height: number; bytes: number };
export type ProcessedImage = { id: string; variants: Record<string, Variant> };

const newId = () => crypto.randomUUID().replaceAll("-", "");

export async function processImage(input: Buffer): Promise<ProcessedImage> {
    let meta: sharp.Metadata;
    try {
        meta = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
    } catch {
        throw new ImageRejectedError("That file isn't a valid image", 400);
    }

    if (!meta.format || !ALLOWED_FORMATS.has(meta.format)) {
        throw new ImageRejectedError("Unsupported image format", 415);
    }

    const id = newId();
    const uploaded: string[] = [];

    try {
        const base = sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, animated: false }).rotate();

        const entries = await Promise.all(
            Object.entries(VARIANTS).map(async ([name, width]) => {
                const { data, info } = await base
                    .clone()
                    .resize({ width, withoutEnlargement: true })
                    .webp({ quality: 80 })
                    .toBuffer({ resolveWithObject: true });

                const key = keyFor("image", id, `${name}.webp`);
                await bucket.write(key, data, { type: "image/webp" });
                uploaded.push(key);

                const variant: Variant = {
                    url: `${env.CDN_URL}/images/${id}/${name}.webp`,
                    width: info.width,
                    height: info.height,
                    bytes: info.size,
                };
                return [name, variant] as const;
            }),
        );

        return { id, variants: Object.fromEntries(entries) };
    } catch (err) {
        await Promise.allSettled(uploaded.map((key) => bucket.delete(key)));
        throw err;
    }
}

const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;

function safeName(raw: string): string | null {
    const name = raw
        .normalize("NFKD")
        .replace(/[^A-Za-z0-9._-]+/g, "-")
        .replace(/^[-.]+/, "")
        .slice(0, 100);
    if (!SAFE_NAME.test(name) || !name.includes(".")) return null;
    return FILE_TYPES[name.split(".").pop()!.toLowerCase()] ? name : null;
}

export async function storeFile(file: File): Promise<ProcessedImage> {
    const name = safeName(file.name);
    if (!name) throw new ImageRejectedError("That file type isn't allowed", 415);

    const def = FILE_TYPES[name.split(".").pop()!.toLowerCase()]!;
    const id = newId();

    await bucket.write(keyFor(def.kind, id, name), file, { type: def.mime });

    return {
        id,
        variants: {
            original: { url: `${env.CDN_URL}/files/${id}/${name}`, width: 0, height: 0, bytes: file.size },
        },
    };
}

export async function deleteImage(id: string, kind?: string): Promise<void> {
    if (!/^[a-f0-9]{32}$/.test(id)) throw new ImageRejectedError("Invalid id", 400);

    const kinds = kind && (KINDS as readonly string[]).includes(kind) ? [kind] : KINDS;
    for (const k of kinds) await deletePrefix(`${k}/${id}/`);
}
