import { env } from "../env";

export type FileKind = "image" | "video" | "audio" | "document" | "font" | "archive";

const MB = 1024 * 1024;

const DEFS: Record<string, { kind: FileKind; mime: string }> = {
    png: { kind: "image", mime: "image/png" },
    jpg: { kind: "image", mime: "image/jpeg" },
    jpeg: { kind: "image", mime: "image/jpeg" },
    gif: { kind: "image", mime: "image/gif" },
    webp: { kind: "image", mime: "image/webp" },
    avif: { kind: "image", mime: "image/avif" },
    svg: { kind: "image", mime: "image/svg+xml" },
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

const MAX_BYTES: Record<FileKind, number> = {
    image: 10 * MB,
    video: 100 * MB,
    audio: 50 * MB,
    document: 25 * MB,
    font: 5 * MB,
    archive: 100 * MB,
};

export const limitFor = (kind: FileKind) => Math.min(MAX_BYTES[kind], env.MAX_UPLOAD_BYTES);

export function classify(name: string) {
    const dot = name.lastIndexOf(".");
    const ext = dot < 0 ? "" : name.slice(dot + 1).toLowerCase();
    const def = DEFS[ext];
    return def ? { ext, ...def } : null;
}

export const typeList = () =>
    Object.entries(DEFS).map(([ext, d]) => ({
        ext,
        kind: d.kind,
        mime: d.mime,
        maxBytes: limitFor(d.kind),
    }));

export function cleanName(name: string): string {
    return (name.split(/[\\/]/).pop() ?? "file").replace(/[\u0000-\u001f]/g, "").slice(0, 120) || "file";
}

const startsWith = (b: Uint8Array, sig: number[], at = 0) => sig.every((v, i) => b[at + i] === v);
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

export async function looksRight(file: File, ext: string): Promise<boolean> {
    const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
    if (head.length === 0) return false;

    switch (ext) {
        case "png":
            return startsWith(head, [0x89, 0x50, 0x4e, 0x47]);
        case "jpg":
        case "jpeg":
            return startsWith(head, [0xff, 0xd8, 0xff]);
        case "gif":
            return startsWith(head, ascii("GIF8"));
        case "webp":
            return startsWith(head, ascii("RIFF")) && startsWith(head, ascii("WEBP"), 8);
        case "avif":
        case "svg":
            return new TextDecoder().decode(head).includes("<svg");
        case "mp4":
        case "m4a":
        case "mov":
            return startsWith(head, ascii("ftyp"), 4);
        case "webm":
            return startsWith(head, [0x1a, 0x45, 0xdf, 0xa3]);
        case "mp3":
            return startsWith(head, ascii("ID3")) || (head[0] === 0xff && ((head[1] ?? 0) & 0xe0) === 0xe0);
        case "wav":
            return startsWith(head, ascii("RIFF")) && startsWith(head, ascii("WAVE"), 8);
        case "ogg":
            return startsWith(head, ascii("OggS"));
        case "flac":
            return startsWith(head, ascii("fLaC"));
        case "pdf":
            return new TextDecoder("latin1").decode(head.slice(0, 1024)).includes("%PDF");
        case "zip":
            return startsWith(head, [0x50, 0x4b, 0x03, 0x04]) || startsWith(head, [0x50, 0x4b, 0x05, 0x06]);
        case "woff":
            return startsWith(head, ascii("wOFF"));
        case "woff2":
            return startsWith(head, ascii("wOF2"));
        case "ttf":
            return startsWith(head, [0x00, 0x01, 0x00, 0x00]) || startsWith(head, ascii("true"));
        case "otf":
            return startsWith(head, ascii("OTTO"));
        case "txt":
        case "csv":
        case "json":
        case "md":
            return !head.includes(0);
        default:
            return false;
    }
}