import { sql } from "../db";
import { PORT_MAX, PORT_MIN, removeContainer, runContainer, type DbRow, type DbType } from "./databases";
import { announceDb } from "./notify";
import { newSqliteSecret } from "./sqldauth";

const newId = () => Buffer.from(crypto.getRandomValues(new Uint8Array(5))).toString("hex");
const newPassword = () => Buffer.from(crypto.getRandomValues(new Uint8Array(18))).toString("base64url");

async function pickPort(): Promise<number> {
    const rows = await sql`SELECT port FROM databases`;
    const used = new Set<number>(rows.map((r: { port: number }) => r.port));
    for (let i = 0; i < 200; i++) {
        const port = PORT_MIN + Math.floor(Math.random() * (PORT_MAX - PORT_MIN + 1));
        if (!used.has(port)) return port;
    }
    throw new Error("No free database ports");
}

export async function createDatabase(userId: string, name: string, type: DbType): Promise<DbRow> {
    const id = newId();
    const port = await pickPort();
    const password = type === "sqlite" ? newSqliteSecret() : newPassword();

    const [row] = (await sql`
        INSERT INTO databases (id, user_id, name, type, container, volume, port, username, password, status)
        VALUES (${id}, ${userId}, ${name}, ${type}, ${`kiln-db-${id}`}, ${`kiln-vol-${id}`},
                ${port}, ${"kiln"}, ${password}, ${"creating"})
        RETURNING *
    `) as DbRow[];

    try {
        await runContainer(row!);
    } catch (e) {
        await removeContainer(row!.container, row!.volume).catch(() => {});
        await sql`DELETE FROM databases WHERE id = ${id}`;
        throw e;
    }

    await sql`UPDATE databases SET status = 'running' WHERE id = ${id}`;
    const created = { ...row!, status: "running" } as DbRow;
    announceDb("created", created);
    return created;
}
