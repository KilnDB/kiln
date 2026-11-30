import { sql } from "../db";
import { logActivity } from "./activity";
import { removeContainer } from "./databases";
import { createDatabase } from "./dbcreate";
import { checkCount } from "./limits";
import { MigrationError, migrateData, waitReady, type Ctl, type Found, type Source } from "./railway";

export type Job = {
    id: string;
    userId: string;
    name: string;
    engine: string;
    status: "running" | "done" | "failed";
    phase: string;
    percent: number;
    detail: string | null;
    error: string | null;
    warnings: number;
    dbId: string | null;
};

const jobs = new Map<string, Job>();
const controls = new Map<string, Ctl>();

const MAX_RUNNING = 3;
const MAX_HOURS = 2;

export const view = (j: Job) => ({
    id: j.id,
    name: j.name,
    engine: j.engine,
    status: j.status,
    phase: j.phase,
    percent: Math.round(j.percent * 10) / 10,
    detail: j.detail,
    error: j.error,
    warnings: j.warnings,
    database_id: j.dbId,
});

async function nextName(userId: string): Promise<{ number: number; name: string }> {
    const [{ n }] = await sql`SELECT COALESCE(MAX(number), 0)::int AS n FROM migrations WHERE user_id = ${userId}`;
    let number = Number(n) + 1;
    for (;;) {
        const name = `Railway Migration #${number}`;
        const [taken] = await sql`SELECT 1 FROM databases WHERE user_id = ${userId} AND name = ${name}`;
        if (!taken) return { number, name };
        number++;
    }
}

export const previewName = async (userId: string) => (await nextName(userId)).name;

export async function startMigration(userId: string, source: Source, found: Found): Promise<Job> {
    const mine = [...jobs.values()].some((j) => j.userId === userId && j.status === "running");
    if (mine) throw new MigrationError("You already have a migration running, wait for it to finish");

    if ([...jobs.values()].filter((j) => j.status === "running").length >= MAX_RUNNING) {
        throw new MigrationError("Kiln is busy with other migrations right now, try again in a few minutes");
    }

    const blocked = await checkCount(userId, "databases");
    if (blocked) throw new MigrationError(((await blocked.json()) as { error: string }).error);

    const { number, name } = await nextName(userId);
    const id = Buffer.from(crypto.getRandomValues(new Uint8Array(6))).toString("hex");

    await sql`
        INSERT INTO migrations (id, user_id, number, name, provider, engine, status, phase)
        VALUES (${id}, ${userId}, ${number}, ${name}, ${"railway"}, ${found.engine}, ${"running"}, ${"Starting"})
    `;

    const job: Job = {
        id,
        userId,
        name,
        engine: found.engine,
        status: "running",
        phase: "Starting",
        percent: 1,
        detail: null,
        error: null,
        warnings: 0,
        dbId: null,
    };
    const ctl: Ctl = { cancelled: false, procs: new Set() };
    jobs.set(id, job);
    controls.set(id, ctl);

    void run(job, source, found, ctl);
    return job;
}

async function run(job: Job, source: Source, found: Found, ctl: Ctl) {
    const limit = setTimeout(() => cancelCtl(ctl), MAX_HOURS * 3600_000);
    let db: Awaited<ReturnType<typeof createDatabase>> | null = null;

    try {
        job.phase = "Creating your new database";
        job.percent = 2;
        db = await createDatabase(job.userId, job.name, found.engine);
        job.dbId = db.id;
        await sql`UPDATE migrations SET db_id = ${db.id} WHERE id = ${job.id}`;

        job.phase = "Waiting for it to start";
        job.percent = 4;
        await waitReady(db, found.engine, ctl);

        const { warnings } = await migrateData(source, found, db, ctl, (p) => {
            job.phase = p.phase;
            job.percent = Math.max(job.percent, Math.min(99, p.percent)); /* never goes backwards */
            job.detail = p.detail ?? null;
        });

        job.warnings = warnings;
        job.phase = "Done";
        job.percent = 100;
        job.detail = null;
        job.status = "done";
        await sql`
            UPDATE migrations SET status = 'done', phase = 'Done', percent = 100, finished_at = now() WHERE id = ${job.id}
        `;

        logActivity({
            userId: job.userId,
            kind: "db.migrated",
            target: { type: "database", id: db.id, name: job.name },
            detail: { engine: found.engine },
            notify: true,
        });
    } catch (e) {
        const message = ctl.cancelled ? "Cancelled" : e instanceof MigrationError ? e.message : "The copy failed, please try again";
        if (!ctl.cancelled && !(e instanceof MigrationError)) {
            console.error("[migrate] failed:", e instanceof Error ? e.message : e);
        }

        job.status = "failed";
        job.error = message;
        job.detail = null;

        if (db) {
            await removeContainer(db.container, db.volume).catch(() => {});
            await sql`DELETE FROM databases WHERE id = ${db.id}`.catch(() => {});
            job.dbId = null;
        }
        await sql`
            UPDATE migrations SET status = 'failed', error = ${message}, finished_at = now() WHERE id = ${job.id}
        `.catch(() => {});
    } finally {
        clearTimeout(limit);
        ctl.procs.clear();
        controls.delete(job.id);
        setTimeout(() => jobs.delete(job.id), 30 * 60_000);
    }
}

function cancelCtl(ctl: Ctl) {
    ctl.cancelled = true;
    for (const p of ctl.procs) p.kill();
}

export function cancelMigration(userId: string, id: string): boolean {
    const job = jobs.get(id);
    const ctl = controls.get(id);
    if (!job || !ctl || job.userId !== userId || job.status !== "running") return false;
    cancelCtl(ctl);
    return true;
}

export async function getMigration(userId: string, id: string) {
    const live = jobs.get(id);
    if (live) return live.userId === userId ? view(live) : null;

    const [row] = await sql`
        SELECT id, name, engine, status, phase, percent, error, db_id
        FROM migrations WHERE id = ${id} AND user_id = ${userId}
    `;
    if (!row) return null;
    return {
        id: row.id as string,
        name: row.name as string,
        engine: row.engine as string,
        status: row.status as Job["status"],
        phase: (row.phase as string) ?? "",
        percent: Number(row.percent),
        detail: null,
        error: (row.error as string | null) ?? null,
        warnings: 0,
        database_id: (row.db_id as string | null) ?? null,
    };
}

export async function failInterruptedMigrations() {
    await sql`
        UPDATE migrations
        SET status = 'failed', error = 'The server restarted during the copy, please try again', finished_at = now()
        WHERE status = 'running'
    `;
}
