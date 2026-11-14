import { appendFile, mkdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { join, sep } from "node:path";
import { ConfigError, parseConfig, parseTomlConfig, type AppConfig } from "./config";
import { assertNoDatabase, checkConfig, checkDockerfile, checkImage } from "./dbguard";
import { docker, dockerOutput, runLogged } from "./docker";
import { env } from "./env";
import { refreshRoutes, usedPorts } from "./ingress";
import { reportDeploy } from "./report";

export type DeployRequest = {
    slug: string;
    repo: { url: string; ref?: string | null; token?: string };
    env: Record<string, string>;
    limits: { memoryMb: number; cpus: number };
    queue?: boolean;
};

type State = {
    slug: string;
    status: "building" | "running" | "failed";
    startedAt: number;
    finishedAt?: number;
    error?: string;
    config?: AppConfig;
    commit?: { sha: string; subject: string };
};

export class BusyError extends Error {}

const cache = new Map<string, State>();
const active = new Set<string>();
const queued = new Map<string, DeployRequest>();

const dirOf = (id: string) => join(env.DATA_DIR, id);
export const containerName = (id: string) => `kiln-app-${id}`;
export const appUrl = (slug: string) => env.APPS_PUBLIC_BASE.replace("{slug}", slug);

async function save(id: string, state: State) {
    cache.set(id, state);
    await mkdir(dirOf(id), { recursive: true });
    await writeFile(join(dirOf(id), "deploy.json"), JSON.stringify(state));
}

async function load(id: string): Promise<State | null> {
    const hit = cache.get(id);
    if (hit) return hit;
    try {
        const state = JSON.parse(await readFile(join(dirOf(id), "deploy.json"), "utf8")) as State;
        cache.set(id, state);
        return state;
    } catch {
        return null;
    }
}

async function inspect(id: string): Promise<{ running: boolean; exitCode: number } | null> {
    try {
        const out = await docker("inspect", "-f", "{{.State.Status}} {{.State.ExitCode}}", containerName(id));
        const [status, code] = out.split(" ");
        return { running: status === "running" || status === "restarting", exitCode: Number(code) };
    } catch {
        return null;
    }
}

export async function getApp(id: string) {
    const state = await load(id);
    if (!state) return null;

    const container = await inspect(id);
    const building = state.status === "building" && active.has(id);

    let status: "building" | "running" | "stopped" | "failed" | "none";
    if (building) status = "building";
    else if (container) status = container.running ? "running" : "stopped";
    else status = state.status === "running" ? "none" : "failed";

    const error =
        state.error ??
        (state.status === "building" && !building ? "The runner restarted during the build" : undefined);

    return {
        slug: state.slug,
        status,
        error,
        url: appUrl(state.slug),
        config: state.config,
        commit: state.commit,
        startedAt: state.startedAt,
        finishedAt: state.finishedAt,
        exitCode: container?.exitCode,
    };
}

export async function failApp(id: string, message: string) {
    const state = await load(id);
    if (!state) return;

    state.status = "failed";
    state.error = message;
    state.finishedAt = Date.now();
    await save(id, state);
    await appendFile(join(dirOf(id), "build.log"), `[kiln] ${message}\n`).catch(() => {});
    await refreshRoutes().catch(() => {});
    void reportDeploy(id, { status: "failed", error: message });
}

async function inside(root: string, path: string, label: string) {
    try {
        const [r, p] = await Promise.all([realpath(root), realpath(path)]);
        if (p === r || p.startsWith(r + sep)) return;
    } catch {
        throw new ConfigError(`${label} doesn't exist in your repo`);
    }
    throw new ConfigError(`${label} has to stay inside your repo`);
}

async function dirSizeMb(path: string): Promise<number> {
    const out = await new Response(Bun.spawn(["du", "-sk", path], { stdout: "pipe" }).stdout).text();
    return Number(out.split("\t")[0]) / 1024;
}

const CONFIG_FILES = ["kiln.yml", "kiln.yaml", "kiln.toml"];

async function readConfig(src: string): Promise<{ config: AppConfig; file: string }> {
    const found: string[] = [];
    for (const name of CONFIG_FILES) {
        if (await Bun.file(join(src, name)).exists()) found.push(name);
    }
    if (found.length > 1) {
        throw new ConfigError(`Found ${found.join(" and ")}, keep just one config file`);
    }

    const file = found[0];
    if (!file) {
        if (await Bun.file(join(src, "kiln.nix")).exists()) {
            throw new ConfigError("kiln.nix isn't supported yet, use kiln.yml or kiln.toml");
        }
        throw new ConfigError("No kiln.yml or kiln.toml found at the root of the repo");
    }

    const path = join(src, file);
    await inside(src, path, file);
    const text = await readFile(path, "utf8");

    return { config: file.endsWith(".toml") ? parseTomlConfig(text) : parseConfig(text), file };
}

function freePort(): number {
    const used = usedPorts();
    for (let i = 0; i < 200; i++) {
        const port = 30000 + Math.floor(Math.random() * 10000);
        if (!used.has(port)) return port;
    }
    throw new Error("No free ports");
}

const BUILDER = "kiln-builder";
const BUILD_NETWORK = "kiln-build";

let builder: Promise<void> | null = null;

function ensureBuilder(): Promise<void> {
    builder ??= (async () => {
        try {
            await docker("buildx", "inspect", BUILDER);
            return;
        } catch {}

        try {
            await docker("network", "inspect", BUILD_NETWORK);
        } catch {
            await docker("network", "create", "-o", "com.docker.network.bridge.name=kiln-build", BUILD_NETWORK);
        }
        await docker(
            "buildx", "create", "--name", BUILDER,
            "--driver", "docker-container",
            "--driver-opt", `network=${BUILD_NETWORK}`,
        );
        await docker("buildx", "inspect", BUILDER, "--bootstrap");
    })().catch((e) => {
        builder = null;
        throw new Error(
            `Couldn't set up the isolated builder (is docker-buildx installed?): ${e instanceof Error ? e.message : e}`,
        );
    });
    return builder;
}

async function rejectCustomSyntax(path: string) {
    const text = await readFile(path, "utf8");
    for (const line of text.split(/\r?\n/)) {
        const directive = /^\s*#\s*([A-Za-z]+)\s*=/.exec(line);
        if (!directive) break;
        if (directive[1]!.toLowerCase() === "syntax") {
            throw new ConfigError("A '# syntax=' line isn't supported, remove it from your Dockerfile");
        }
    }
}

export async function startDeploy(id: string, req: DeployRequest): Promise<"started" | "queued"> {
    if (active.has(id)) {
        if (req.queue) {
            queued.set(id, req); /* only the newest waiting request matters */
            return "queued";
        }
        throw new BusyError("A deploy is already running for this app");
    }
    active.add(id);

    const state: State = { slug: req.slug, status: "building", startedAt: Date.now() };
    try {
        await save(id, state);
    } catch (e) {
        active.delete(id);
        throw e;
    }

    void pipeline(id, req, state);
    return "started";
}

async function pipeline(id: string, req: DeployRequest, state: State) {
    const dir = dirOf(id);
    const src = join(dir, "src");
    const logPath = join(dir, "build.log");
    const log = (msg: string) => appendFile(logPath, `[kiln] ${msg}\n`);

    try {
        await rm(src, { recursive: true, force: true });
        await writeFile(logPath, "");

        await log(`Cloning ${req.repo.url}${req.repo.ref ? ` @ ${req.repo.ref}` : ""}`);

        const cloneEnv: Record<string, string> = { GIT_TERMINAL_PROMPT: "0" };
        if (req.repo.token) {
            const basic = Buffer.from(`x-access-token:${req.repo.token}`).toString("base64");
            cloneEnv.GIT_CONFIG_COUNT = "1";
            cloneEnv.GIT_CONFIG_KEY_0 = "http.https://github.com/.extraheader";
            cloneEnv.GIT_CONFIG_VALUE_0 = `Authorization: basic ${basic}`;
        }

        const cloned = await runLogged(
            [
                "git", "clone", "--depth", "1", "--no-tags", "--single-branch",
                ...(req.repo.ref ? ["--branch", req.repo.ref] : []),
                "--", req.repo.url, src,
            ],
            logPath,
            { timeoutMs: 120_000, env: cloneEnv },
        );
        if (cloned !== 0) {
            throw new Error(
                req.repo.token
                    ? "Couldn't clone the repo, check the branch name and that Kiln can still access it on GitHub"
                    : "Couldn't clone the repo, check that it's public and the branch name is right",
            );
        }
        const mb = await dirSizeMb(src);
        if (mb > env.MAX_REPO_MB) {
            throw new Error(`The repo is ${Math.round(mb)} MB, the limit is ${env.MAX_REPO_MB} MB`);
        }

        const head = await new Response(
            Bun.spawn(["git", "-C", src, "log", "-1", "--format=%H%x09%s"], { stdout: "pipe" }).stdout,
        ).text();
        const [sha, ...subject] = head.trim().split("\t");
        if (sha) {
            state.commit = { sha, subject: subject.join("\t").slice(0, 200) };
            await log(`Commit ${sha.slice(0, 7)}: ${state.commit.subject}`);
        }

        const { config, file } = await readConfig(src);
        checkConfig(config);
        state.config = config;
        await save(id, state);
        await log(`Found ${file} (port ${config.run.port})`);

        let image: string;
        if (config.build.image) {
            await log(`Pulling ${config.build.image}`);
            const pulled = await runLogged(["docker", "pull", config.build.image], logPath, {
                timeoutMs: env.BUILD_TIMEOUT_MS,
            });
            if (pulled !== 0) throw new Error("Couldn't pull that image");
            image = config.build.image;
        } else {
            const context = join(src, config.build.context);
            const dockerfile = join(src, config.build.dockerfile);
            await inside(src, context, "build.context");
            await inside(src, dockerfile, "build.dockerfile");
            await rejectCustomSyntax(dockerfile);
            checkDockerfile(await readFile(dockerfile, "utf8"));
            await ensureBuilder();

            image = `kiln-app-${id}:${Date.now().toString(36)}`;
            await log(`Building ${config.build.dockerfile}`);
            const built = await runLogged(
                [
                    "docker", "buildx", "build",
                    "--builder", BUILDER,
                    "--load",
                    "--progress=plain",
                    "--build-arg", `BUILDKIT_CACHE_MOUNT_NS=${id}`,
                    "-t", image,
                    "-f", dockerfile,
                    context,
                ],
                logPath,
                { timeoutMs: env.BUILD_TIMEOUT_MS },
            );
            if (built !== 0) throw new Error("The build failed, see the log above");
        }

        await checkImage(image);

        await runContainer(id, req, config, image, logPath, log);

        const old = (
            await docker("image", "ls", "--format", "{{.Repository}}:{{.Tag}}", "--filter", `reference=kiln-app-${id}`)
        )
            .split("\n")
            .filter((t) => t && t !== image);
        for (const tag of old) await docker("image", "rm", tag).catch(() => {});

        state.status = "running";
        state.error = undefined;
        await log(`Live at ${appUrl(req.slug)}`);
    } catch (e) {
        state.status = "failed";
        state.error = e instanceof Error ? e.message : String(e);
        await log(`Failed: ${state.error}`).catch(() => {});
    } finally {
        state.finishedAt = Date.now();
        await save(id, state).catch(() => {});
        void reportDeploy(id, {
            status: state.status === "running" ? "running" : "failed",
            error: state.error,
            commit: state.commit,
        });
        await rm(src, { recursive: true, force: true }).catch(() => {});
        active.delete(id);

        const next = queued.get(id);
        if (next) {
            queued.delete(id);
            startDeploy(id, next).catch((e) => console.error("Queued deploy couldn't start:", e));
        }
    }
}

async function runContainer(
    id: string,
    req: DeployRequest,
    config: AppConfig,
    image: string,
    logPath: string,
    log: (msg: string) => Promise<void>,
) {
    const name = containerName(id);
    const memoryMb = Math.min(config.resources.memoryMb, req.limits.memoryMb, env.MAX_MEMORY_MB);
    const cpus = Math.min(config.resources.cpus, req.limits.cpus, env.MAX_CPUS);

    const vars = {
        ...config.run.env,
        ...req.env,
        PORT: String(config.run.port),
        KILN_APP_URL: appUrl(req.slug),
    };

    await docker("rm", "-f", name).catch(() => {});
    await refreshRoutes();
    await log(`Starting (${memoryMb} MB, ${cpus} CPU)`);

    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
        const hostPort = freePort();
        try {
            await docker(
                "run", "-d", "--init",
                "--name", name,
                "--restart", "unless-stopped",
                "--label", "kiln.app=1",
                "--label", `kiln.id=${id}`,
                "--label", `kiln.slug=${req.slug}`,
                "--label", `kiln.hostport=${hostPort}`,
                "--memory", `${memoryMb}m`,
                "--memory-swap", `${memoryMb}m`,
                "--cpus", String(cpus),
                "--pids-limit", "256",
                "--cap-drop", "ALL",
                "--cap-add", "NET_BIND_SERVICE",
                "--security-opt", "no-new-privileges",
                "--read-only",
                "--tmpfs", "/tmp:rw,nosuid,size=128m",
                "--log-driver", "json-file",
                "--log-opt", "max-size=10m",
                "--log-opt", "max-file=3",
                "--network", env.APPS_NETWORK,
                "-p", `127.0.0.1:${hostPort}:${config.run.port}`,
                ...(env.RUNTIME ? ["--runtime", env.RUNTIME] : []),
                ...Object.entries(vars).flatMap(([k, v]) => ["-e", `${k}=${v}`]),
                image,
                ...(config.run.command ?? []),
            );
            lastError = undefined;
            break;
        } catch (e) {
            lastError = e;
            if (!/port is already allocated|address already in use/i.test(String(e))) break;
        }
    }
    if (lastError) throw lastError;

    await Bun.sleep(3000);
    const state = await inspect(id);
    if (!state?.running) {
        const tail = await dockerOutput("logs", "--tail", "30", name).catch(() => "");
        await appendFile(logPath, tail);
        throw new Error(`The app stopped right after starting (exit code ${state?.exitCode ?? "?"}), see the log above`);
    }

    try {
        await assertNoDatabase(name);
    } catch (e) {
        await refreshRoutes().catch(() => {});
        throw e;
    }

    await refreshRoutes();
}

export const startApp = (id: string) => docker("start", containerName(id));
export const stopApp = (id: string) => docker("stop", containerName(id));
export const restartApp = (id: string) => docker("restart", containerName(id));

export async function deleteApp(id: string) {
    queued.delete(id);
    await docker("rm", "-f", containerName(id)).catch(() => {});
    const images = await docker("image", "ls", "-q", "--filter", `reference=kiln-app-${id}`).catch(() => "");
    for (const image of images.split("\n").filter(Boolean)) await docker("image", "rm", image).catch(() => {});
    await rm(dirOf(id), { recursive: true, force: true });
    cache.delete(id);
    await refreshRoutes();
}

export async function buildLog(id: string): Promise<string> {
    const file = Bun.file(join(dirOf(id), "build.log"));
    if (!(await file.exists())) return "";
    return file.slice(Math.max(0, file.size - 200_000)).text();
}

export const runLog = (id: string, tail = 300) =>
    dockerOutput("logs", "--tail", String(tail), containerName(id)).catch(() => "");