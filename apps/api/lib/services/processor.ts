import { env } from "../env";

export type ProcessedImage = {
    id: string;
    variants: Record<
        string,
        { url: string; width: number; height: number; bytes: number }
    >;
};

export class ProcessorRejectedError extends Error {
    constructor(
        message: string,
        public status: number,
    ) {
        super(message);
    }
}

export async function sendToProcessor(
    file: File,
    meta?: { kind: string; mime: string },
): Promise<ProcessedImage> {
    const form = new FormData();
    form.append("file", file, file.name);
    if (meta) {
        form.append("kind", meta.kind);
        form.append("mime", meta.mime);
    }

    const res = await fetch(`${env.PROCESSOR_URL}/process`, {
        method: "POST",
        headers: { Authorization: `Bearer ${env.PROCESSOR_API_KEY}` },
        body: form,
        signal: AbortSignal.timeout(300_000),
    });

    if (res.status === 413 || res.status === 415) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new ProcessorRejectedError(body.error ?? "File rejected", res.status);
    }
    if (!res.ok) throw new Error(`File processor responded ${res.status}`);

    return (await res.json()) as ProcessedImage;
}

export async function deleteFromProcessor(id: string): Promise<void> {
    const res = await fetch(`${env.PROCESSOR_URL}/images/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${env.PROCESSOR_API_KEY}` },
        signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`Image processor responded ${res.status}`);
}