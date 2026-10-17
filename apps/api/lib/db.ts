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

    await sql`
        CREATE TABLE IF NOT EXISTS databases (
            id          TEXT PRIMARY KEY,
            user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            name        TEXT NOT NULL,
            type        TEXT NOT NULL CHECK (type IN ('redis', 'postgres', 'sqlite', 'mongo')),
            container   TEXT NOT NULL,
            volume      TEXT NOT NULL,
            port        INTEGER NOT NULL UNIQUE,
            username    TEXT NOT NULL,
            password    TEXT NOT NULL,
            status      TEXT NOT NULL,
            created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
            UNIQUE (user_id, name)
        )
    `
    await sql`
        CREATE TABLE IF NOT EXISTS api_keys (
            user_id       BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            key_hash      TEXT UNIQUE NOT NULL,
            prefix        TEXT NOT NULL,
            created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
            last_used_at  TIMESTAMPTZ
        )
    `
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT`;

    await sql`
        CREATE TABLE IF NOT EXISTS database_members (
            db_id       TEXT NOT NULL REFERENCES databases(id) ON UPDATE CASCADE ON DELETE CASCADE,
            user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            role        TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'manager')),
            created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
            PRIMARY KEY (db_id, user_id)
        )
    `;

    await sql`
        CREATE TABLE IF NOT EXISTS database_invites (
            id          TEXT PRIMARY KEY,
            token_hash  TEXT UNIQUE NOT NULL,
            db_id       TEXT NOT NULL REFERENCES databases(id) ON UPDATE CASCADE ON DELETE CASCADE,
            created_by  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            expires_at  TIMESTAMPTZ NOT NULL,
            created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
        )
    `;

    await sql`CREATE INDEX IF NOT EXISTS database_invites_db_idx ON database_invites (db_id)`;
    await sql`ALTER TABLE databases ADD COLUMN IF NOT EXISTS webhook_url TEXT`;

    await sql`
        ALTER TABLE images
            ADD COLUMN IF NOT EXISTS name TEXT,
            ADD COLUMN IF NOT EXISTS mime TEXT,
            ADD COLUMN IF NOT EXISTS kind TEXT
    `;
}