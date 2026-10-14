import { SQL } from "bun";
import { env } from "./env";

export const sql = new SQL(env.DATABASE_URL);

export async function migrate() {
    await sql`
        CREATE TABLE IF NOT EXISTS users (
            id          BIGSERIAL PRIMARY KEY,
            github_id   BIGINT UNIQUE NOT NULL,
            username    TEXT NOT NULL,
            name        TEXT,
            email       TEXT,
            avatar_url  TEXT,
            created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
        )
    `;

    await sql`
        CREATE TABLE IF NOT EXISTS sessions (
            id          TEXT PRIMARY KEY,
            user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            expires_at  TIMESTAMPTZ NOT NULL,
            created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
        )
    `;

    await sql`CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions (user_id)`;

    await sql`
        CREATE TABLE IF NOT EXISTS auth_events (
            id          BIGSERIAL PRIMARY KEY,
            user_id     BIGINT REFERENCES users(id) ON DELETE SET NULL,
            event       TEXT NOT NULL,
            ip          INET,
            user_agent  TEXT,
            created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
        )
    `;

    await sql`CREATE INDEX IF NOT EXISTS auth_events_user_id_idx ON auth_events (user_id, created_at DESC)`;

    await sql`
        CREATE TABLE IF NOT EXISTS images (
            id          TEXT PRIMARY KEY,
            user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            variants    JSONB NOT NULL,
            created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
        )
    `;

    await sql`CREATE INDEX IF NOT EXISTS images_user_id_idx ON images (user_id, created_at DESC)`;
}