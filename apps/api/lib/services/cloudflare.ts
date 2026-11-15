import { env } from "../env";

export class CloudflareError extends Error {
    constructor(
        message: string,
        public status: number,
    ) {
        super(message);
    }
}

export const customDomainsEnabled = () => !!(env.CLOUDFLARE_API_TOKEN && env.CLOUDFLARE_ZONE_ID && env.APPS_DOMAIN);

export type Hostname = {
    id: string;
    status: string;
    verification_errors?: string[];
    ssl?: { status?: string; validation_errors?: { message: string }[] };
};

async function cf<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(`https://api.cloudflare.com/client/v4/zones/${env.CLOUDFLARE_ZONE_ID}${path}`, {
        ...init,
        headers: { Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15_000),
    });
    const body = (await res.json().catch(() => null)) as {
        success?: boolean;
        result?: T;
        errors?: { message: string }[];
    } | null;

    if (!res.ok || !body?.success) {
        throw new CloudflareError(
            body?.errors?.map((e) => e.message).join("; ") || `Cloudflare answered ${res.status}`,
            res.status,
        );
    }
    return body.result as T;
}

export const createHostname = (hostname: string) =>
    cf<Hostname>("/custom_hostnames", {
        method: "POST",
        body: JSON.stringify({ hostname, ssl: { method: "http", type: "dv" } }),
    });

export const getHostname = (id: string) => cf<Hostname>(`/custom_hostnames/${id}`);

export async function deleteHostname(id: string) {
    try {
        await cf(`/custom_hostnames/${id}`, { method: "DELETE" });
    } catch (e) {
        if (!(e instanceof CloudflareError && e.status === 404)) throw e; /* already gone is fine */
    }
}
