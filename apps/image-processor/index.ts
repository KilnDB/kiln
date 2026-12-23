import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "./lib/env";
import {
  FILE_KINDS,
  ImageRejectedError,
  deleteImage,
  processImage,
  storeFile,
} from "./lib/process";

const digest = (value: string) => createHash("sha256").update(value).digest();
const authorized = (req: Request) => {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  return timingSafeEqual(digest(token), digest(env.PROCESSOR_API_KEY));
};

Bun.serve({
  port: env.PORT,
  idleTimeout: 120,
  maxRequestBodySize:
    Math.max(env.MAX_UPLOAD_BYTES, env.MAX_FILE_BYTES) + 1024 * 1024,
  async fetch(req) {
    const startedAt = performance.now();
    const url = new URL(req.url);

    let res: Response;
    try {
      if (url.pathname === "/health") {
        res = Response.json({ ok: true });
      } else if (!authorized(req)) {
        res = Response.json({ error: "Unauthorized" }, { status: 401 });
      } else if (req.method === "POST" && url.pathname === "/process") {
        const form = await req.formData();
        const file = form.get("file");
        const kind = String(form.get("kind") ?? "image");

        if (!(file instanceof File) || file.size === 0) {
          res = Response.json({ error: "Missing file" }, { status: 400 });
        } else if (kind === "image") {
          if (file.size > env.MAX_UPLOAD_BYTES) {
            res = Response.json(
              {
                error: `Files can be up to ${Math.round(env.MAX_UPLOAD_BYTES / 1024 / 1024)} MB`,
              },
              { status: 413 },
            );
          } else {
            res = Response.json(
              await processImage(Buffer.from(await file.arrayBuffer())),
              { status: 201 },
            );
          }
        } else if (FILE_KINDS.has(kind)) {
          if (file.size > env.MAX_FILE_BYTES) {
            res = Response.json(
              {
                error: `${kind} files can be up to ${Math.round(env.MAX_FILE_BYTES / 1024 / 1024)} MB`,
              },
              { status: 413 },
            );
          } else {
            res = Response.json(await storeFile(file), { status: 201 });
          }
        } else {
          res = Response.json({ error: "Unknown kind" }, { status: 400 });
        }
      } else if (
        req.method === "DELETE" &&
        url.pathname.startsWith("/images/")
      ) {
        const id = url.pathname.slice("/images/".length);
        await deleteImage(id, url.searchParams.get("kind") ?? undefined);
        res = new Response(null, { status: 204 });
      } else {
        res = Response.json({ error: "Not found" }, { status: 404 });
      }
    } catch (err) {
      if (err instanceof ImageRejectedError) {
        res = Response.json({ error: err.message }, { status: err.status });
      } else {
        console.error(err);
        res = Response.json({ error: "Processing failed" }, { status: 500 });
      }
    }

    const ms = Math.round(performance.now() - startedAt);
    console.log(`${req.method} ${url.pathname} ${res.status} ${ms}ms`);
    return res;
  },
});

console.log(`running:${env.PORT}`);
