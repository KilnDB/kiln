import { hasBadOrigin } from "../http";
import { getSessionUser, type User } from "./session";

export async function requireAdmin(req: Request, mutating: boolean): Promise<User | Response> {
    const user = await getSessionUser(req);
    if (!user || user.role !== "admin") {
        return Response.json({ error: "Not found" }, { status: 404 });
    }

    if (mutating) {
        if (hasBadOrigin(req)) return Response.json({ error: "Forbidden" }, { status: 403 });
        console.log(`[admin] ${user.username} (${user.id}) ${req.method} ${new URL(req.url).pathname}`);
    }
    return user;
}