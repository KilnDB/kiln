
import { isIP } from "node:net";
import { env } from "./env";

type IpSource = {
  requestIP(req: Request): { address: string } | null;
};

export function getClientIp(
  req: Request,
  server: IpSource,
): string | null {
  if (env.TRUST_PROXY) {
    // Cloudflare client IP
    const cfIp = req.headers.get("cf-connecting-ip")?.trim();
    if (cfIp && isIP(cfIp)) return cfIp;

    // Standard reverse proxy fallback
    const forwarded = req.headers
      .get("x-forwarded-for")
      ?.split(",")[0]
      ?.trim();

    if (forwarded && isIP(forwarded)) return forwarded;

    const real = req.headers.get("x-real-ip")?.trim();
    if (real && isIP(real)) return real;
  }

  return server.requestIP(req)?.address ?? null;
}
