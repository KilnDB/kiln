import { sql } from "../db";
import { env } from "../env";
import { CloudflareError, createHostname, customDomainsEnabled, deleteHostname, getHostname, type Hostname } from "./cloudflare";

export class DomainError extends Error {
    constructor(
        message: string,
        public status = 400,
    ) {
        super(message);
    }
}

export type DomainRow = {
    id: string;
    app_id: string;
    domain: string;
    token: string;
    status: "unverified" | "pending" | "active" | "error";
    cf_id: string | null;
    detail: string | null;
    created_at: Date;
    checked_at: Date | null;
};

const MAX_PER_APP = 3;
const LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;
const RESERVED_TLDS = ["localhost", "local", "internal", "test", "invalid", "example", "lan", "arpa"];

const hostOf = (url: string) => {
    try {
        return new URL(url).hostname.toLowerCase();
    } catch {
        return "";
    }
};

export function parseDomain(raw: unknown): string {
    const d = typeof raw === "string" ? raw.trim().toLowerCase().replace(/\.$/, "") : "";
    const labels = d.split(".");
    const tld = labels[labels.length - 1] ?? "";

    if (
        !d ||
        d.length > 253 ||
        labels.length < 2 ||
        !labels.every((l) => LABEL.test(l)) ||
        !/^([a-z]{2,63}|xn--[a-z0-9-]+)$/.test(tld)
    ) {
        throw new DomainError("Enter a domain like app.example.com, with no https:// and no path");
    }

    const ours = [env.APPS_DOMAIN, hostOf(env.FRONTEND_URL)].filter(Boolean);
    if (RESERVED_TLDS.includes(tld) || ours.some((o) => d === o || d.endsWith(`.${o}`))) {
        throw new DomainError("That domain can't be used");
    }
    return d;
}

const randomHex = (bytes: number) => Buffer.from(crypto.getRandomValues(new Uint8Array(bytes))).toString("hex");

async function txtRecords(name: string): Promise<string[]> {
    try {
        const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=TXT`, {
            headers: { accept: "application/dns-json" },
            signal: AbortSignal.timeout(6000),
        });
        if (!res.ok) return [];
        const data = (await res.json()) as { Answer?: { type: number; data: string }[] };
        return (data.Answer ?? [])
            .filter((a) => a.type === 16)
            .map((a) => a.data.replace(/"\s*"/g, "").replace(/^"|"$/g, ""));
    } catch {
        return [];
    }
}

async function save(id: string, patch: { status?: string; cf_id?: string; detail?: string | null }) {
    await sql`
        UPDATE app_domains
        SET status = COALESCE(${patch.status ?? null}::text, status),
            cf_id = COALESCE(${patch.cf_id ?? null}::text, cf_id),
            detail = ${patch.detail ?? null},
            checked_at = now()
        WHERE id = ${id}
    `;
}

function holdUp(h: Hostname, target: string): string | null {
    const problems = [...(h.verification_errors ?? []), ...(h.ssl?.validation_errors ?? []).map((e) => e.message)];
    if (problems.some((p) => /does not CNAME/i.test(p))) return `Waiting for the CNAME to point to ${target}`;
    if (problems.length) return problems.join(". ").slice(0, 300);
    if (h.status !== "active") return `Waiting for the DNS to point to ${target}`;
    if (h.ssl?.status !== "active") return "Issuing the certificate, this can take a few minutes";
    return null;
}

export async function refreshDomain(row: DomainRow, slug: string) {
    const target = `${slug}.${env.APPS_DOMAIN}`;
    try {
        if (row.status === "unverified") {
            const found = await txtRecords(`_kiln-challenge.${row.domain}`);
            if (!found.includes(`kiln-verify=${row.token}`)) {
                return await save(row.id, { detail: "Waiting for the TXT record" });
            }

            const [taken] = await sql`
                SELECT 1 AS x FROM app_domains WHERE domain = ${row.domain} AND status <> 'unverified' AND id <> ${row.id}
            `;
            if (taken) return await save(row.id, { detail: "This domain is already connected to another app" });

            const [{ n }] = await sql`SELECT count(*)::int AS n FROM app_domains WHERE cf_id IS NOT NULL`;
            if (n >= env.MAX_CUSTOM_HOSTNAMES) {
                return await save(row.id, { detail: "We can't add more custom domains right now, try again later" });
            }

            const h = await createHostname(row.domain);
            return await save(row.id, { status: "pending", cf_id: h.id, detail: holdUp(h, target) });
        }

        if (row.cf_id) {
            const h = await getHostname(row.cf_id);
            const active = h.status === "active" && h.ssl?.status === "active";
            await save(row.id, { status: active ? "active" : "pending", detail: active ? null : holdUp(h, target) });
        }
    } catch (e) {
        if (e instanceof CloudflareError && e.status === 404) {
            return save(row.id, { status: "error", detail: "This domain is no longer registered. Remove it and add it again." });
        }
        console.error(`[domains] ${row.domain}:`, e instanceof Error ? e.message : e);
        await save(row.id, { detail: "Couldn't check just now, trying again soon" }).catch(() => {});
    }
}

export const view = (row: DomainRow) => ({
    id: row.id,
    domain: row.domain,
    status: row.status,
    detail: row.detail,
    txt:
        row.status === "unverified"
            ? { name: `_kiln-challenge.${row.domain}`, value: `kiln-verify=${row.token}` }
            : null,
    created_at: row.created_at,
});

export async function listDomains(appId: string, slug: string) {
    const select = () =>
        sql`SELECT * FROM app_domains WHERE app_id = ${appId} ORDER BY created_at` as Promise<DomainRow[]>;
    let rows = await select();

    const stale = rows.filter((r) => {
        const age = r.checked_at ? Date.now() - new Date(r.checked_at).getTime() : Infinity;
        return r.status === "active" ? age > 3_600_000 : r.status !== "error" && age > 8_000;
    });
    if (stale.length) {
        await Promise.all(stale.map((r) => refreshDomain(r, slug)));
        rows = await select();
    }
    return rows.map(view);
}

export async function addDomain(appId: string, raw: unknown) {
    const domain = parseDomain(raw);

    const [{ n }] = await sql`SELECT count(*)::int AS n FROM app_domains WHERE app_id = ${appId}`;
    if (n >= MAX_PER_APP) throw new DomainError(`An app can have up to ${MAX_PER_APP} custom domains`);

    const [live] = await sql`SELECT 1 AS x FROM app_domains WHERE domain = ${domain} AND status <> 'unverified'`;
    if (live) throw new DomainError("That domain is already connected to an app", 409);

    try {
        const [row] = await sql`
            INSERT INTO app_domains (id, app_id, domain, token)
            VALUES (${randomHex(8)}, ${appId}, ${domain}, ${randomHex(12)})
            RETURNING *
        `;
        return view(row as DomainRow);
    } catch (e) {
        if (String((e as { code?: unknown })?.code) === "23505") throw new DomainError("You've already added that domain", 409);
        throw e;
    }
}

export async function removeDomain(appId: string, domainId: string): Promise<boolean> {
    const [row] = await sql`SELECT id, cf_id FROM app_domains WHERE id = ${domainId} AND app_id = ${appId}`;
    if (!row) return false;

    if (row.cf_id) await deleteHostname(row.cf_id);
    await sql`DELETE FROM app_domains WHERE id = ${row.id}`;
    return true;
}

export async function removeDomainsOf(appIds: string[]) {
    if (!customDomainsEnabled()) return;
    for (const id of appIds) {
        const rows = await sql`SELECT cf_id FROM app_domains WHERE app_id = ${id} AND cf_id IS NOT NULL`;
        for (const r of rows) await deleteHostname(r.cf_id);
    }
}
