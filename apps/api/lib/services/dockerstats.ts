const SOCKET = process.env.DOCKER_SOCKET ?? "/var/run/docker.sock";

async function engine(path: string): Promise<any | null> {
    try {
        const res = await fetch(`http://localhost${path}`, { unix: SOCKET, signal: AbortSignal.timeout(8000) });
        return res.ok ? await res.json() : null;
    } catch {
        return null;
    }
}

export type RawStats = {
    id: string;
    cpuNs: number;
    mem: number;
    memLimit: number;
    rx: number;
    tx: number;
};

export async function containerStats(name: string): Promise<RawStats | null> {
    const s = await engine(`/containers/${encodeURIComponent(name)}/stats?stream=false&one-shot=true`);
    if (!s?.id) return null;

    const nets = Object.values(s.networks ?? {}) as { rx_bytes?: number; tx_bytes?: number }[];
    const mem = s.memory_stats?.stats ?? {};
    return {
        id: s.id,
        cpuNs: s.cpu_stats?.cpu_usage?.total_usage ?? 0,
        mem: Math.max(0, (s.memory_stats?.usage ?? 0) - (mem.inactive_file ?? mem.total_inactive_file ?? mem.cache ?? 0)),
        memLimit: s.memory_stats?.limit ?? 0,
        rx: nets.reduce((n, x) => n + (x.rx_bytes ?? 0), 0),
        tx: nets.reduce((n, x) => n + (x.tx_bytes ?? 0), 0),
    };
}

const cpus = new Map<string, number>();
export async function cpuLimit(name: string, id: string): Promise<number> {
    const hit = cpus.get(id);
    if (hit !== undefined) return hit;
    const info = await engine(`/containers/${encodeURIComponent(name)}/json`);
    const limit = (info?.HostConfig?.NanoCpus ?? 0) / 1e9;
    cpus.set(id, limit);
    return limit;
}

const last = new Map<string, { at: number; id: string; cpuNs: number; rx: number; tx: number }>();

export function deltas(key: string, s: RawStats, now = Date.now()) {
    const prev = last.get(key);
    last.set(key, { at: now, id: s.id, cpuNs: s.cpuNs, rx: s.rx, tx: s.tx });

    if (!prev || prev.id !== s.id) return null;

    const seconds = (now - prev.at) / 1000;
    if (seconds <= 0) return null;
    return {
        cpu: Math.max(0, (s.cpuNs - prev.cpuNs) / 1e9 / seconds),
        rx: Math.max(0, s.rx - prev.rx),
        tx: Math.max(0, s.tx - prev.tx),
    };
}
