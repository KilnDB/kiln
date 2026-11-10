import { createWriteStream } from "node:fs";
import { env } from "./env";

export async function docker(...args: string[]): Promise<string> {
    const proc = Bun.spawn(["docker", ...args], { stdout: "pipe", stderr: "pipe" });
    const [out, err, code] = await Promise.all([
        new Response(proc.stdout).text(),
        new Response(proc.stderr).text(),
        proc.exited,
    ]);
    if (code !== 0) throw new Error(err.trim() || `docker exited with ${code}`);
    return out.trim();
}

export async function dockerOutput(...args: string[]): Promise<string> {
    const proc = Bun.spawn(["docker", ...args], { stdout: "pipe", stderr: "pipe" });
    const [out, err, code] = await Promise.all([
        new Response(proc.stdout).text(),
        new Response(proc.stderr).text(),
        proc.exited,
    ]);
    if (code !== 0) throw new Error(err.trim() || `docker exited with ${code}`);
    return out + err;
}

const MAX_LOG_BYTES = 2 * 1024 * 1024;

export async function runLogged(
    cmd: string[],
    logPath: string,
    opts: { timeoutMs: number; env?: Record<string, string> },
): Promise<number> {
    const out = createWriteStream(logPath, { flags: "a" });
    let written = 0;
    let truncated = false;

    const write = (chunk: Uint8Array) => {
        if (written > MAX_LOG_BYTES) {
            if (!truncated) {
                truncated = true;
                out.write("\n[kiln] the log is too long, the rest is hidden\n");
            }
            return;
        }
        written += chunk.length;
        out.write(chunk);
    };

    const proc = Bun.spawn(cmd, {
        env: { ...process.env, ...opts.env },
        stdout: "pipe",
        stderr: "pipe",
    });

    const limit = Number.isFinite(opts.timeoutMs) && opts.timeoutMs > 0 ? opts.timeoutMs : 10 * 60_000;

    let timedOut = false;
    const timer = setTimeout(() => {
        timedOut = true;
        proc.kill();
    }, limit);

    const pump = async (stream: ReadableStream<Uint8Array>) => {
        for await (const chunk of stream) write(chunk);
    };
    await Promise.all([pump(proc.stdout), pump(proc.stderr)]);
    const code = await proc.exited;
    clearTimeout(timer);

    if (timedOut) out.write(`\n[kiln] stopped after ${Math.round(limit / 1000)}s\n`);
    await new Promise<void>((resolve) => out.end(resolve));

    return timedOut ? 124 : code;
}

export async function ensureNetwork() {
    try {
        await docker("network", "inspect", env.APPS_NETWORK);
    } catch {
        await docker(
            "network", "create",
            "--opt", "com.docker.network.bridge.enable_icc=false",
            env.APPS_NETWORK,
        );
    }
}