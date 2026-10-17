import { sql } from "../db";

export const COLORS = {
    green: 0x57f287,
    red: 0xed4245,
    yellow: 0xfee75c,
    blue: 0x5865f2,
    gold: 0xf0c685,
} as const;

export type Color = keyof typeof COLORS;
export type Field = { name: string; value: string; inline?: boolean };
export type Embed = { title: string; color: Color; description?: string; fields?: Field[] };

const HOOK_RE =
    /^https:\/\/(?:(?:canary|ptb)\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/(\d{17,20})\/([\w-]{20,100})$/;

export function parseWebhook(input: unknown): { url: string; id: string; token: string } | null {
    if (typeof input !== "string") return null;
    const url = input.trim();
    const m = HOOK_RE.exec(url);
    return m ? { url, id: m[1]!, token: m[2]! } : null;
}

export function previewWebhook(url: string): string {
    const hook = parseWebhook(url);
    return hook ? `https://discord.com/api/webhooks/${hook.id}/••••${hook.token.slice(-4)}` : "set";
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function payload(embed: Embed): string {
    return JSON.stringify({
        allowed_mentions: { parse: [] } /* names can't ping anyone */,
        embeds: [
            {
                title: clip(embed.title, 256),
                description: embed.description ? clip(embed.description, 4096) : undefined,
                color: COLORS[embed.color],
                fields: embed.fields?.slice(0, 25).map((f) => ({
                    name: clip(f.name, 256),
                    value: clip(f.value, 1024) || "-",
                    inline: f.inline,
                })),
                footer: { text: "Kiln" },
                timestamp: new Date().toISOString(),
            },
        ],
    });
}

const post = (url: string, body: string) =>
    fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        redirect: "manual",
        signal: AbortSignal.timeout(10_000),
    });

export async function testWebhook(url: string, dbName: string): Promise<{ ok: boolean; status: number }> {
    try {
        const res = await post(
            url,
            payload({
                title: "Kiln is connected",
                color: "green",
                description: "You'll get updates for this database in this channel.",
                fields: [{ name: "Database", value: `\`${dbName}\``, inline: true }],
            }),
        );
        return { ok: res.ok, status: res.status };
    } catch {
        return { ok: false, status: 0 };
    }
}

type Job = { body: string; tries: number };
type Lane = { jobs: Job[]; running: boolean };
const lanes = new Map<string, Lane>();

async function drain(url: string, lane: Lane) {
    lane.running = true;

    while (lane.jobs.length) {
        const job = lane.jobs.shift()!;
        try {
            const res = await post(url, job.body);

            if (res.status === 429 && job.tries < 3) {
                const data = (await res.json().catch(() => null)) as { retry_after?: number } | null;
                lane.jobs.unshift({ ...job, tries: job.tries + 1 });
                await sleep(Math.ceil((data?.retry_after ?? 1) * 1000));
                continue;
            }

            if (res.status === 404 || res.status === 401) {
                /* deleted on Discord's side: stop calling it */
                await sql`UPDATE databases SET webhook_url = NULL WHERE webhook_url = ${url}`;
                lane.jobs.length = 0;
                break;
            }

            if (!res.ok) console.error("Discord webhook responded", res.status);
        } catch (e) {
            console.error("Discord webhook failed:", e);
        }
        await sleep(500); /* Discord allows about 5 calls per 2 seconds per webhook */
    }

    lane.running = false;
    if (!lane.jobs.length) lanes.delete(url);
}

export function sendEmbed(url: string, embed: Embed) {
    const lane = lanes.get(url) ?? { jobs: [], running: false };
    lanes.set(url, lane);

    if (lane.jobs.length >= 20) lane.jobs.shift();
    lane.jobs.push({ body: payload(embed), tries: 0 });

    if (!lane.running) void drain(url, lane);
}