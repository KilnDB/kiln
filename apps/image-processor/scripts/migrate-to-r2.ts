/// <reference types="bun" />
/**
 *   bun run scripts/migrate-to-r2.ts --dry            shows what it would copy
 *   bun run scripts/migrate-to-r2.ts                  copies everything that isn't in the bucket yet
 *   bun run scripts/migrate-to-r2.ts --delete         also removes each local folder once it's checked in the bucket
 *   bun run scripts/migrate-to-r2.ts /path/to/folder  a different source folder
 */
import { readdir, rm, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { FILE_TYPES } from "../lib/process";
import { bucket, keyFor } from "../lib/storage";

const args = process.argv.slice(2);
const dry = args.includes("--dry");
const remove = args.includes("--delete");
const source = resolve(args.find((a) => !a.startsWith("--")) ?? join(import.meta.dir, "../../../storage/images"));

const ID_RE = /^[a-f0-9]{32}$/;
const VARIANT_RE = /^(thumb|medium|large)\.webp$/;

function describe(name: string): { kind: string; mime: string } | null {
    if (VARIANT_RE.test(name)) return { kind: "image", mime: "image/webp" };
    const def = FILE_TYPES[name.split(".").pop()?.toLowerCase() ?? ""];
    return def ? { kind: def.kind, mime: def.mime } : null;
}

let copied = 0;
let skipped = 0;
let failed = 0;
let bytes = 0;

console.log(`${dry ? "[dry run] " : ""}Reading ${source}`);

for (const id of await readdir(source)) {
    if (!ID_RE.test(id)) continue;

    const dir = join(source, id);
    if (!(await stat(dir)).isDirectory()) continue;

    let clean = true;
    for (const name of await readdir(dir)) {
        const info = describe(name);
        if (!info) {
            console.warn(`  ? ${id}/${name}: unknown type, left alone`);
            clean = false;
            continue;
        }

        const key = keyFor(info.kind, id, name);
        const path = join(dir, name);
        const size = Bun.file(path).size;

        try {
            if (await bucket.exists(key)) {
                skipped++;
                continue;
            }
            if (dry) {
                console.log(`  would copy ${key} (${size} bytes)`);
                copied++;
                continue;
            }

            await bucket.write(key, Bun.file(path), { type: info.mime });

            if ((await bucket.file(key).stat()).size !== size) throw new Error("size didn't match after upload");

            copied++;
            bytes += size;
        } catch (e) {
            failed++;
            clean = false;
            console.error(`  x ${key}: ${e instanceof Error ? e.message : e}`);
        }
    }

    if (remove && !dry && clean) await rm(dir, { recursive: true, force: true });
}

console.log(
    `${dry ? "Would copy" : "Copied"} ${copied} file(s)${dry ? "" : ` (${(bytes / 1024 ** 2).toFixed(1)} MB)`}, ` +
        `${skipped} already there, ${failed} failed.`,
);
process.exit(failed > 0 ? 1 : 0);
