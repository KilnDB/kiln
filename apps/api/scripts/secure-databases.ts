import { sql } from "../lib/db";
import { onDbNetwork, recreateContainer, stopContainer, type DbRow } from "../lib/services/databases";
import { hasSqliteSecret, newSqliteSecret } from "../lib/services/sqldauth";

const rows = (await sql`SELECT * FROM databases ORDER BY created_at`) as DbRow[];

for (const row of rows) {
    try {
        const needsSecret = row.type === "sqlite" && !hasSqliteSecret(row.password);
        const needsNetwork = !(await onDbNetwork(row.container));

        if (!needsSecret && !needsNetwork) {
            console.log(`${row.id} (${row.type}): already fine`);
            continue;
        }

        let current = row;
        if (needsSecret) {
            const secret = newSqliteSecret();
            await sql`UPDATE databases SET password = ${secret} WHERE id = ${row.id}`;
            current = { ...row, password: secret };
        }

        await recreateContainer(current);
        if (row.status === "paused") await stopContainer(row.container);
        console.log(`${row.id} (${row.type}): updated`);
    } catch (e) {
        console.error(`${row.id} (${row.type}): FAILED`, e);
    }
}

process.exit(0);
