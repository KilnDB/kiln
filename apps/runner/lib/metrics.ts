import { docker } from "./docker";
import { env } from "./env";
import { containerStats, cpuLimit, deltas } from "./stats";

const EDGES = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000];

type Acc = {
    requests: number;
    errors: number;
    clientErrors: number;
    bytesIn: number;
    bytesOut: number;
    latSum: number;
    lat: number[];
};

const fresh = (): Acc => ({
    requests: 0,
    errors: 0,
    clientErrors: 0,
    bytesIn: 0,
    bytesOut: 0,
    latSum: 0,
    lat: new Array(EDGES.length + 1).fill(0),
});

const accs = new Map<string, Acc>();

function acc(id: string): Acc {
    let a = accs.get(id);
    if (!a) {
        a = fresh();
        accs.set(id, a);
    }
    return a;
}

export const countIn = (id: string, bytes: number) => void (acc(id).bytesIn += bytes);
export const countOut = (id: string, bytes: number) => void (acc(id).bytesOut += bytes);

export function countRequest(id: string, status: number, ms: number) {
    const a = acc(id);
    a.requests++;
    if (status >= 500) a.errors++;
    else if (status >= 400) a.clientErrors++;
    a.latSum += ms;

    let i = 0;
    while (i < EDGES.length && ms > EDGES[i]!) i++;
    a.lat[i]!++;
}

function p95(a: Acc): number {
    if (a.requests === 0) return 0;
    const target = a.requests * 0.95;
    let seen = 0;
    for (let i = 0; i < a.lat.length; i++) {
        seen += a.lat[i]!;
        if (seen >= target) return EDGES[i] ?? EDGES[EDGES.length - 1]! * 2;
    }
    return EDGES[EDGES.length - 1]! * 2;
}

async function push(samples: unknown[]) {
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const res = await fetch(`${env.API_URL}/internal/metrics`, {
                method: "POST",
                headers: { Authorization: `Bearer ${env.RUNNER_API_KEY}`, "Content-Type": "application/json" },
                body: JSON.stringify({ samples }),
                signal: AbortSignal.timeout(10_000),
            });
            if (res.ok) return;
        } catch {}
        await Bun.sleep(2000 * (attempt + 1));
    }
    console.error("[metrics] couldn't send this minute's numbers to the API");
}

export function startMetrics() {
    let busy = false;

    const flush = async () => {
        if (busy) return;
        busy = true;
        try {
            const list = await docker("ps", "--filter", "label=kiln.app=1", "--format", `{{.Names}} {{.Label "kiln.id"}}`);
            const samples: unknown[] = [];

            for (const row of list.split("\n").filter(Boolean)) {
                const [name, id] = row.split(" ");
                if (!name || !id) continue;

                const stats = await containerStats(name);
                if (!stats) continue;

                const d = deltas(`app:${id}`, stats);
                const cpus = await cpuLimit(name, stats.id);
                const a = accs.get(id) ?? fresh();

                samples.push({
                    app: id,
                    data: {
                        requests: a.requests,
                        errors: a.errors,
                        client_errors: a.clientErrors,
                        bytes_in: a.bytesIn,
                        bytes_out: a.bytesOut,
                        lat_sum: a.latSum,
                        lat_p95: p95(a),
                        mem: stats.mem,
                        mem_limit: stats.memLimit,
                        cpu_limit: cpus,
                        ...(d ? { cpu: d.cpu } : {}),
                    },
                });
            }

            accs.clear();
            if (samples.length) await push(samples);
        } catch (e) {
            console.error("[metrics] flush failed:", e);
        } finally {
            busy = false;
        }
    };

    setTimeout(() => {
        void flush();
        setInterval(flush, 60_000);
    }, 60_000 - (Date.now() % 60_000) + 2_000);
}
