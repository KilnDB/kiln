import { env } from "../env";

export const DB_TYPES = ["redis", "postgres", "sqlite", "mongo"] as const;
export type DbType = (typeof DB_TYPES)[number];

export const PORT_MIN = 20000;
export const PORT_MAX = 29999;

export type DbRow = {
    id: string;
    user_id: string;
    name: string;
    type: DbType;
    container: string;
    volume: string;
    port: number;
    username: string;
    password: string;
    status: string;
    created_at: Date;
    webhook_url?: string | null;
    allowed_origins?: string[];
};

async function docker(...args: string[]): Promise<string> {
    const proc = Bun.spawn(["docker", ...args], { stdout: "pipe", stderr: "pipe" });
    const [out, err, code] = await Promise.all([
        new Response(proc.stdout).text(),
        new Response(proc.stderr).text(),
        proc.exited,
    ]);
    if (code !== 0) throw new Error(err.trim() || `docker exited with ${code}`);
    return out.trim();
}

const isMissing = (err: unknown) => err instanceof Error && /no such/i.test(err.message);

function spec(type: DbType, username: string, password: string) {
    switch (type) {
        case "postgres":
            return {
                image: "postgres:16-alpine",
                internalPort: 5432,
                mount: "/var/lib/postgresql/data",
                bind: "0.0.0.0",
                env: [
                    `POSTGRES_USER=${username}`,
                    `POSTGRES_PASSWORD=${password}`,
                    "POSTGRES_DB=kiln",
                ],
                cmd: [] as string[],
            };
        case "redis":
            return {
                image: "redis:7-alpine",
                internalPort: 6379,
                mount: "/data",
                bind: "0.0.0.0",
                env: [] as string[],
                cmd: ["redis-server", "--requirepass", password, "--appendonly", "yes"],
            };
        case "mongo":
            return {
                image: "mongo:7",
                internalPort: 27017,
                mount: "/data/db",
                bind: "0.0.0.0",
                env: [
                    `MONGO_INITDB_ROOT_USERNAME=${username}`,
                    `MONGO_INITDB_ROOT_PASSWORD=${password}`,
                ],
                cmd: [] as string[],
            };
        case "sqlite":
            return {
                image: "ghcr.io/tursodatabase/libsql-server:latest",
                internalPort: 8080,
                mount: "/var/lib/sqld",
                bind: "127.0.0.1",
                env: [] as string[],
                cmd: [] as string[],
            };
    }
}

export async function runContainer(row: DbRow) {
    const s = spec(row.type, row.username, row.password);
    await docker(
        "run", "-d",
        "--name", row.container,
        "--restart", "unless-stopped",
        "--memory", "256m",
        "--cpus", "0.5",
        "--label", "kiln.db=1",
        "-v", `${row.volume}:${s.mount}`,
        "-p", `${s.bind}:${row.port}:${s.internalPort}`,
        ...s.env.flatMap((e) => ["-e", e]),
        s.image,
        ...s.cmd,
    );
}

export const startContainer = (container: string) => docker("start", container);
export const stopContainer = (container: string) => docker("stop", container);
export const restartContainer = (container: string) => docker("restart", container);
export const renameContainer = (from: string, to: string) => docker("rename", from, to);

export async function removeContainer(container: string, volume: string) {
    try {
        await docker("rm", "-f", container);
    } catch (err) {
        if (!isMissing(err)) throw err;
    }
    try {
        await docker("volume", "rm", volume);
    } catch (err) {
        if (!isMissing(err)) throw err;
    }
}

export function connectionString(row: DbRow): string {
    const host = row.type === "sqlite" ? "127.0.0.1" : env.DB_PUBLIC_HOST;
    switch (row.type) {
        case "postgres":
            return `postgres://${row.username}:${row.password}@${host}:${row.port}/kiln`;
        case "redis":
            return `redis://:${row.password}@${host}:${row.port}`;
        case "mongo":
            return `mongodb://${row.username}:${row.password}@${host}:${row.port}`;
        case "sqlite":
            return `http://${host}:${row.port}`;
    }
}