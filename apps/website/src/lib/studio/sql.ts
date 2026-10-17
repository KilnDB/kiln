import type { DbType } from "../../lib/api";

export type SqlType = "postgres" | "sqlite";
export const isSql = (t: DbType): t is SqlType => t === "postgres" || t === "sqlite";

export type Column = {
    name: string;
    type: string;
    udt: string;
    notNull: boolean;
    default: string | null;
    pk: boolean;
};

export type TableInfo = { name: string; columns: Column[] };

export type QueryResult = {
    rows?: Record<string, unknown>[];
    columns?: string[];
    count?: number;
    truncated?: boolean;
    rowsAffected?: number;
    affected?: number | null;
};

export type RunFn = (sql: string, params?: unknown[]) => Promise<QueryResult>;

export const q = (ident: string) => `"${ident.replace(/"/g, '""')}"`;

export const ph = (type: SqlType, i: number, col?: Column) =>
    type === "postgres" ? `$${i}${col ? `::${q(col.udt)}` : ""}` : "?";

export function cellText(v: unknown): string {
    if (v === null || v === undefined) return "NULL";
    if (typeof v === "object") return JSON.stringify(v);
    return String(v);
}

export async function loadSchema(type: SqlType, run: RunFn): Promise<TableInfo[]> {
    const map = new Map<string, TableInfo>();
    const add = (table: string, col: Column) => {
        const t = map.get(table) ?? { name: table, columns: [] };
        t.columns.push(col);
        map.set(table, t);
    };

    if (type === "postgres") {
        const cols = await run(`
            SELECT c.table_name, c.column_name, c.data_type, c.udt_name, c.is_nullable, c.column_default
            FROM information_schema.columns c
            JOIN information_schema.tables t
              ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
            WHERE c.table_schema = 'public'
            ORDER BY c.table_name, c.ordinal_position
        `);
        const pks = await run(`
            SELECT kcu.table_name, kcu.column_name
            FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage kcu
              ON kcu.constraint_name = tc.constraint_name AND kcu.table_schema = tc.table_schema
            WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_schema = 'public'
        `);
        const pkSet = new Set((pks.rows ?? []).map((r) => `${r.table_name}.${r.column_name}`));

        for (const r of cols.rows ?? []) {
            add(String(r.table_name), {
                name: String(r.column_name),
                type: String(r.data_type),
                udt: String(r.udt_name),
                notNull: r.is_nullable === "NO",
                default: r.column_default == null ? null : String(r.column_default),
                pk: pkSet.has(`${r.table_name}.${r.column_name}`),
            });
        }
    } else {
        const res = await run(`
            SELECT m.name AS table_name, p.name AS column_name, p.type AS data_type,
                   p."notnull" AS not_null, p.dflt_value AS dflt, p.pk AS pk
            FROM sqlite_master m, pragma_table_info(m.name) p
            WHERE m.type = 'table' AND m.name NOT LIKE 'sqlite_%'
            ORDER BY m.name, p.cid
        `);
        for (const r of res.rows ?? []) {
            add(String(r.table_name), {
                name: String(r.column_name),
                type: String(r.data_type || "any"),
                udt: String(r.data_type || ""),
                notNull: Number(r.not_null) === 1,
                default: r.dflt == null ? null : String(r.dflt),
                pk: Number(r.pk) > 0,
            });
        }
    }

    return [...map.values()];
}

export function toCsv(columns: string[], rows: Record<string, unknown>[]): string {
    const esc = (v: unknown) => {
        if (v === null || v === undefined) return "";
        const s = typeof v === "object" ? JSON.stringify(v) : String(v);
        return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    return [columns.map(esc).join(","), ...rows.map((r) => columns.map((c) => esc(r[c])).join(","))].join("\n");
}