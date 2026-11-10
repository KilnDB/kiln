import { env } from "../env";

export class RunnerError extends Error {
    constructor(
        message: string,
        public status: number,
    ) {
        super(message);
    }
}

export const runnerEnabled = () => !!env.RUNNER_API_KEY;

export type RunnerApp = {
    slug: string;
    status: "building" | "running" | "stopped" | "failed" | "none";
    error?: string;
    url: string;
    config?: unknown;
    startedAt?: number;
    finishedAt?: number;
    exitCode?: number;
    commit?: { sha: string; subject: string };
};

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${env.RUNNER_URL}${path}`, {
        method,
        headers: {
            Authorization: `Bearer ${env.RUNNER_API_KEY}`,
            ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(30_000),
    });
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    if (!res.ok) throw new RunnerError(data?.error ?? `Runner responded ${res.status}`, res.status);
    return data as T;
}

export type DeployBody = {
    slug: string;
    repo: { url: string; ref: string | null; token?: string };
    env: Record<string, string>;
    limits: { memoryMb: number; cpus: number };
    queue?: boolean;
};

export const runner = {
    deploy: (id: string, body: DeployBody) => call<{ ok: true }>("POST", `/apps/${id}/deploy`, body),

    async get(id: string): Promise<RunnerApp | null> {
        try {
            return await call<RunnerApp>("GET", `/apps/${id}`);
        } catch (e) {
            if (e instanceof RunnerError && e.status === 404) return null;
            throw e;
        }
    },

    start: (id: string) => call("POST", `/apps/${id}/start`),
    stop: (id: string) => call("POST", `/apps/${id}/stop`),
    restart: (id: string) => call("POST", `/apps/${id}/restart`),
    logs: (id: string, type: "build" | "run") => call<{ log: string }>("GET", `/apps/${id}/logs?type=${type}`),
    deploy: (id: string, body: DeployBody) => call<{ ok: true; queued?: boolean }>("POST", `/apps/${id}/deploy`, body),

    async remove(id: string) {
        await call("DELETE", `/apps/${id}`);
    },
};