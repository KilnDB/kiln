import { hasBadOrigin } from "../http";
import { getSessionUser, type User } from "./session";

export class BannedError extends Error {
  constructor() {
    super("Account is banned");
  }
}

export const bannedResponse = () =>
  Response.json(
    { error: "Your account is banned", banned: true },
    { status: 403 },
  );

export async function requireAdmin(
  req: Request,
  mutating: boolean,
): Promise<User | Response> {
  const user = await getSessionUser(req);
  if (!user || user.role !== "admin") {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  if (mutating) {
    if (hasBadOrigin(req))
      return Response.json({ error: "Forbidden" }, { status: 403 });
    console.log(
      `[admin] ${user.username} (${user.id}) ${req.method} ${new URL(req.url).pathname}`,
    );
  }
  return user;
}
