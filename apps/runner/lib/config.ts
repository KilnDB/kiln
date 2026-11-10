import { parse } from "yaml";

export class ConfigError extends Error {}

export type AppConfig = {
    name?: string;
    build: { image?: string; dockerfile: string; context: string };
    run: { port: number; command?: string[]; env: Record<string, string> };
    resources: { memoryMb: number; cpus: number };
};

const SOON = ["volumes", "tcp"];

const isObj = (v: unknown): v is Record<string, unknown> =>
    !!v && typeof v === "object" && !Array.isArray(v);

function only(obj: Record<string, unknown>, allowed: string[], where: string) {
    for (const key of Object.keys(obj)) {
        if (SOON.includes(key)) throw new ConfigError(`${where}${key} isn't supported yet`);
        if (!allowed.includes(key)) throw new ConfigError(`Unknown key ${where}${key}`);
    }
}

function relPath(value: unknown, field: string, fallback: string): string {
    if (value === undefined) return fallback;
    if (
        typeof value !== "string" ||
        !value ||
        value.length > 200 ||
        value.startsWith("/") ||
        value.includes("\\") ||
        value.split("/").includes("..")
    ) {
        throw new ConfigError(`${field} must be a path inside your repo`);
    }
    return value;
}

function memory(value: unknown): number {
    if (value === undefined) return 256;
    const m = /^(\d+(?:\.\d+)?)\s*([mg])b?$/i.exec(String(value).trim());
    if (!m) throw new ConfigError("resources.memory must look like 512m or 1g");
    const mb = Math.round(Number(m[1]) * (m[2]!.toLowerCase() === "g" ? 1024 : 1));
    if (mb < 64) throw new ConfigError("resources.memory must be at least 64m");
    return mb;
}

function cpus(value: unknown): number {
    if (value === undefined) return 0.5;
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0.1 || n > 64) throw new ConfigError("resources.cpu must be between 0.1 and 64");
    return n;
}

const IMAGE_RE = /^[a-z0-9][a-z0-9._/-]{0,200}(?::[A-Za-z0-9._-]{1,128})?(?:@sha256:[a-f0-9]{64})?$/;
const ENV_KEY_RE = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;

function validate(doc: Record<string, unknown>): AppConfig {
    only(doc, ["name", "build", "run", "resources"], "");

    const build = doc.build ?? {};
    if (!isObj(build)) throw new ConfigError("build must be an object");
    only(build, ["image", "dockerfile", "context"], "build.");

    let image: string | undefined;
    if (build.image !== undefined) {
        if (typeof build.image !== "string" || !IMAGE_RE.test(build.image)) {
            throw new ConfigError("build.image isn't a valid image name");
        }
        if (build.dockerfile !== undefined || build.context !== undefined) {
            throw new ConfigError("Use either build.image or build.dockerfile, not both");
        }
        image = build.image;
    }

    const run = doc.run;
    if (!isObj(run)) throw new ConfigError("run is required, with at least run.port");
    only(run, ["port", "command", "env"], "run.");

    const port = Number(run.port);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new ConfigError("run.port must be the port your app listens on (1-65535)");
    }

    let command: string[] | undefined;
    if (run.command !== undefined) {
        if (
            !Array.isArray(run.command) ||
            run.command.length === 0 ||
            run.command.length > 32 ||
            !run.command.every((c) => typeof c === "string" && c.length <= 1000)
        ) {
            throw new ConfigError('run.command must be a list of strings, like ["bun", "run", "start"]');
        }
        command = run.command as string[];
    }

    const env: Record<string, string> = {};
    if (run.env !== undefined) {
        if (!isObj(run.env)) throw new ConfigError("run.env must be a map of NAME to value");
        const entries = Object.entries(run.env);
        if (entries.length > 50) throw new ConfigError("run.env can have up to 50 variables");
        for (const [key, value] of entries) {
            if (!ENV_KEY_RE.test(key) || key.startsWith("KILN_")) {
                throw new ConfigError(`${key} isn't a valid variable name`);
            }
            if (!["string", "number", "boolean"].includes(typeof value) || String(value).length > 4096) {
                throw new ConfigError(`run.env.${key} must be a short string, number or boolean`);
            }
            env[key] = String(value);
        }
    }

    const resources = doc.resources ?? {};
    if (!isObj(resources)) throw new ConfigError("resources must be an object");
    only(resources, ["memory", "cpu"], "resources.");

    return {
        name: typeof doc.name === "string" ? doc.name.slice(0, 60) : undefined,
        build: {
            image,
            dockerfile: relPath(build.dockerfile, "build.dockerfile", "Dockerfile"),
            context: relPath(build.context, "build.context", "."),
        },
        run: { port, command, env },
        resources: { memoryMb: memory(resources.memory), cpus: cpus(resources.cpu) },
    };
}

export function parseConfig(text: string): AppConfig {
    if (text.length > 64 * 1024) throw new ConfigError("kiln.yml is too large");

    let doc: unknown;
    try {
        doc = parse(text);
    } catch (e) {
        throw new ConfigError(`kiln.yml isn't valid YAML: ${String((e as Error).message).split("\n")[0]}`);
    }
    if (!isObj(doc)) throw new ConfigError("kiln.yml must be a YAML object");

    return validate(doc);
}

const TOML_KEYS = ["name", "port", "command", "env", "memory", "cpu", "dockerfile", "context", "image"];

const TOML_NAMES: [RegExp, string][] = [
    [/\brun\.(port|command|env)\b/g, "kiln.$1"],
    [/\bresources\.(memory|cpu)\b/g, "kiln.$1"],
    [/\bbuild\.(image|dockerfile|context)\b/g, "kiln.$1"],
];

export function parseTomlConfig(text: string): AppConfig {
    if (text.length > 64 * 1024) throw new ConfigError("kiln.toml is too large");

    let doc: unknown;
    try {
        doc = Bun.TOML.parse(text);
    } catch (e) {
        throw new ConfigError(`kiln.toml isn't valid TOML: ${String((e as Error).message).split("\n")[0]}`);
    }
    if (!isObj(doc)) throw new ConfigError("kiln.toml must be a TOML table");

    for (const key of Object.keys(doc)) {
        if (key !== "kiln") throw new ConfigError(`Unknown table [${key}], everything goes under [kiln]`);
    }
    const k = doc.kiln;
    if (!isObj(k)) throw new ConfigError("kiln.toml needs a [kiln] table");

    for (const key of Object.keys(k)) {
        if (SOON.includes(key)) throw new ConfigError(`kiln.${key} isn't supported yet`);
        if (!TOML_KEYS.includes(key)) throw new ConfigError(`Unknown key kiln.${key}`);
    }

    try {
        return validate({
            name: k.name,
            build: { image: k.image, dockerfile: k.dockerfile, context: k.context },
            run: { port: k.port, command: k.command, env: k.env },
            resources: { memory: k.memory, cpu: k.cpu },
        });
    } catch (e) {
        if (e instanceof ConfigError) {
            throw new ConfigError(TOML_NAMES.reduce((msg, [re, to]) => msg.replace(re, to), e.message));
        }
        throw e;
    }
}