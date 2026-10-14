import { resolve } from "node:path";

export const env = {
    PORT: Number(process.env.PORT ?? 4200),
    STORAGE_DIR:
        process.env.STORAGE_DIR ?? resolve(import.meta.dir, "../../../storage/images"),
};