import { api, type Db } from "./api";

export type Col = { name: string; type: string; nullable: boolean; pk: boolean };
export type Table = { name: string; cols: Col[] };
export type SqlResult = {
    rows: Record<string, unknown>[];
    count: number;
    truncated: boolean;
    raw: unknown;
    ms: number;
};

export const isSqlDb = (d: Pick<Db, "type">) => d.type === "postgres" || d.type === "sqlite";

export const ident = (s: string) => `"${s.replaceAll('"', '""')}"`;
export const lit = (v: string | null) =>
    v === null ? "NULL" : `'${v.replaceAll("\0", "").replaceAll("'", "''")}'`;

export const cellText = (v: unknown) =>
    v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);

const yes = (v: unknown) => v === true || v === 1 || v === "1" || v === "t" || v === "true";

export async function runSql(dbId: string, sql: string): Promise<SqlResult> {
    const t0 = performance.now();
    const raw = await api<any>(`/db/${dbId}/query`, { method: "POST", json: { sql } });
    const rows: Record<string, unknown>[] = Array.isArray(raw?.rows) ? raw.rows : [];
    return {
        rows,
        count: raw?.count ?? rows.length,
        truncated: !!raw?.truncated,
        raw,
        ms: Math.round(performance.now() - t0),
    };
}

const PG_SCHEMA = `
select c.table_name as t, c.column_name as c, c.data_type as ty,
       (c.is_nullable = 'YES') as nullable,
       exists (
         select 1 from information_schema.table_constraints tc
         join information_schema.key_column_usage k
           on k.constraint_name = tc.constraint_name
          and k.table_schema = tc.table_schema
          and k.table_name = tc.table_name
         where tc.constraint_type = 'PRIMARY KEY'
           and tc.table_schema = c.table_schema
           and tc.table_name = c.table_name
           and k.column_name = c.column_name
       ) as pk
from information_schema.columns c
join information_schema.tables tb
  on tb.table_schema = c.table_schema and tb.table_name = c.table_name
 and tb.table_type = 'BASE TABLE'
where c.table_schema = 'public'
order by c.table_name, c.ordinal_position`;

const SQLITE_SCHEMA = `
select m.name as t, p.name as c, p.type as ty,
       (p."notnull" = 0) as nullable, (p.pk > 0) as pk
from sqlite_master m
join pragma_table_info(m.name) p
where m.type = 'table' and m.name not like 'sqlite_%'
order by m.name, p.cid`;

export async function loadSchema(db: Db): Promise<Table[]> {
    const { rows } = await runSql(db.id, db.type === "sqlite" ? SQLITE_SCHEMA : PG_SCHEMA);
    const map = new Map<string, Table>();
    for (const r of rows) {
        const name = String(r.t);
        let t = map.get(name);
        if (!t) map.set(name, (t = { name, cols: [] }));
        t.cols.push({
            name: String(r.c),
            type: String(r.ty || "any").toLowerCase(),
            nullable: yes(r.nullable),
            pk: yes(r.pk),
        });
    }
    return [...map.values()];
}

export function toCsv(rows: Record<string, unknown>[], cols: string[]): string {
    const esc = (v: unknown) => {
        const s = cellText(v);
        return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
    };
    return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
}

export type Tok = { t: string; c: string };

const KEYWORDS = new Set(
    (
        "select from where and or not in is null like ilike between join left right inner outer full cross " +
        "on as group by order having limit offset insert into values update set delete create table alter " +
        "drop index view primary key foreign references default unique distinct union all case when then " +
        "else end exists asc desc returning with true false if begin commit rollback pragma explain analyze " +
        "add column constraint cascade truncate using over partition"
    ).split(" "),
);

const TOKEN =
    /(--[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|('(?:[^']|'')*'?)|("(?:[^"]|"")*"?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)(?=(\s*\())?|([\s\S])/g;

export function highlightSql(src: string): Tok[] {
    const out: Tok[] = [];
    for (const m of src.matchAll(TOKEN)) {
        const [text, com, str, qid, num, id, call] = m;
        let c = "";
        if (com) c = "comment";
        else if (str) c = "string";
        else if (qid) c = "ident";
        else if (num) c = "number";
        else if (id) c = KEYWORDS.has(id.toLowerCase()) ? "keyword" : call ? "fn" : "";
        out.push({ t: text, c });
    }
    return out;
}