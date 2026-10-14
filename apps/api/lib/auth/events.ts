import { sql } from "../db";

export type AuthEvent = "login" | "login_failed" | "logout";

export async function logAuthEvent(
    event: AuthEvent,
    req: Request,
    ip: string | null,
    userId: string | null = null,
) {
    try {
        await sql`
            INSERT INTO auth_events (user_id, event, ip, user_agent)
            VALUES (${userId}, ${event}, ${ip}::inet, ${req.headers.get("user-agent")})
        `;
    } catch (err) {
        console.error("Failed to log auth event:", err);
    }
}