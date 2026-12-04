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
    `;
  await sql`
        CREATE TABLE IF NOT EXISTS api_keys (
            user_id       BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            key_hash      TEXT UNIQUE NOT NULL,
            prefix        TEXT NOT NULL,
            created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
            last_used_at  TIMESTAMPTZ
        )
    `;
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
  await sql`
        CREATE TABLE IF NOT EXISTS apps (
            id          TEXT PRIMARY KEY,
            user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            name        TEXT NOT NULL,
            slug        TEXT UNIQUE NOT NULL,
            repo_url    TEXT NOT NULL,
            repo_ref    TEXT,
            created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
            UNIQUE (user_id, name)
        )
    `;

  await sql`
        CREATE TABLE IF NOT EXISTS app_env (
            app_id  TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
            key     TEXT NOT NULL,
            value   TEXT NOT NULL,
            PRIMARY KEY (app_id, key)
        )
    `;

  await sql`
        CREATE TABLE IF NOT EXISTS github_links (
            user_id     BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            token       TEXT NOT NULL,
            scopes      TEXT NOT NULL,
            created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
        )
    `;

  await sql`
        ALTER TABLE apps
            ADD COLUMN IF NOT EXISTS github_repo_id BIGINT,
            ADD COLUMN IF NOT EXISTS github_hook_id BIGINT,
            ADD COLUMN IF NOT EXISTS repo_private BOOLEAN NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS auto_deploy BOOLEAN NOT NULL DEFAULT false
    `;

  await sql`CREATE INDEX IF NOT EXISTS apps_github_repo_idx ON apps (github_repo_id)`;

  await sql`ALTER TABLE databases ADD COLUMN IF NOT EXISTS allowed_origins JSONB NOT NULL DEFAULT '[]'::jsonb`;

  await sql`
        CREATE TABLE IF NOT EXISTS role_limits (
            role           TEXT PRIMARY KEY,
            max_databases  INT,
            max_apps       INT,
            max_cdn_bytes  BIGINT
        )
    `;

  await sql`
        INSERT INTO role_limits (role, max_databases, max_apps, max_cdn_bytes) VALUES
            ('default', 5, 3, 1073741824),
            ('beta', 10, 10, 10737418240),
            ('admin', NULL, NULL, NULL)
        ON CONFLICT (role) DO NOTHING
    `;

  await sql`
        ALTER TABLE users
            ADD COLUMN IF NOT EXISTS max_databases INT,
            ADD COLUMN IF NOT EXISTS max_apps INT,
            ADD COLUMN IF NOT EXISTS max_cdn_bytes BIGINT
    `;

  await sql`ALTER TABLE images ADD COLUMN IF NOT EXISTS bytes BIGINT NOT NULL DEFAULT 0`;

  await sql`
        UPDATE images
        SET bytes = COALESCE((SELECT SUM((v.value->>'bytes')::bigint) FROM jsonb_each(variants) v), 0)
        WHERE bytes = 0
    `;

  await sql`
        CREATE TABLE IF NOT EXISTS beta_invites (
            id          TEXT PRIMARY KEY,
            token_hash  TEXT UNIQUE NOT NULL,
            email       TEXT NOT NULL,
            note        TEXT,
            created_by  BIGINT REFERENCES users(id) ON DELETE SET NULL,
            created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
            expires_at  TIMESTAMPTZ NOT NULL,
            used_at     TIMESTAMPTZ,
            used_by     BIGINT REFERENCES users(id) ON DELETE SET NULL
        )
    `;

  await sql`CREATE INDEX IF NOT EXISTS beta_invites_email_idx ON beta_invites (email)`;

  await sql`
        CREATE TABLE IF NOT EXISTS database_keys (
            id            TEXT PRIMARY KEY,
            db_id         TEXT NOT NULL REFERENCES databases(id) ON DELETE CASCADE ON UPDATE CASCADE,
            name          TEXT NOT NULL,
            key_hash      TEXT UNIQUE NOT NULL,
            prefix        TEXT NOT NULL,
            created_by    BIGINT REFERENCES users(id) ON DELETE SET NULL,
            created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
            last_used_at  TIMESTAMPTZ
        )
    `;

  await sql`CREATE INDEX IF NOT EXISTS database_keys_db_idx ON database_keys (db_id)`;

  await sql`
        ALTER TABLE users
            ADD COLUMN IF NOT EXISTS tos_accepted_at TIMESTAMPTZ,
            ADD COLUMN IF NOT EXISTS tos_version TEXT
    `;

  await sql`
        CREATE TABLE IF NOT EXISTS activity_log (
            id           BIGSERIAL PRIMARY KEY,
            user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            kind         TEXT NOT NULL,
            target_type  TEXT,
            target_id    TEXT,
            target_name  TEXT,
            actor        TEXT,
            detail       JSONB,
            notify       BOOLEAN NOT NULL DEFAULT false,
            read_at      TIMESTAMPTZ,
            created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
        )
    `;
  await sql`CREATE INDEX IF NOT EXISTS activity_user_time_idx ON activity_log (user_id, id DESC)`;

  await sql`
        CREATE INDEX IF NOT EXISTS activity_unread_idx ON activity_log (user_id, id DESC)
        WHERE notify AND read_at IS NULL
    `;

  await sql`
        CREATE TABLE IF NOT EXISTS app_metrics (
            app_id  TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
            ts      TIMESTAMPTZ NOT NULL,
            data    JSONB NOT NULL,
            PRIMARY KEY (app_id, ts)
        )
    `;
  await sql`
        CREATE TABLE IF NOT EXISTS db_metrics (
            db_id   TEXT NOT NULL REFERENCES databases(id) ON DELETE CASCADE ON UPDATE CASCADE,
            ts      TIMESTAMPTZ NOT NULL,
            data    JSONB NOT NULL,
            PRIMARY KEY (db_id, ts)
        )
    `;

  await sql`
        CREATE TABLE IF NOT EXISTS app_domains (
            id          TEXT PRIMARY KEY,
            app_id      TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
            domain      TEXT NOT NULL,
            token       TEXT NOT NULL,
            status      TEXT NOT NULL DEFAULT 'unverified',
            cf_id       TEXT,
            detail      TEXT,
            created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
            checked_at  TIMESTAMPTZ,
            UNIQUE (app_id, domain)
        )
    `;

  await sql`CREATE UNIQUE INDEX IF NOT EXISTS app_domains_live_idx ON app_domains (domain) WHERE status <> 'unverified'`;

  await sql`
        CREATE TABLE IF NOT EXISTS github_installations (
            id             BIGINT NOT NULL,
            user_id        BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            account_login  TEXT NOT NULL,
            account_type   TEXT NOT NULL,
            created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
            PRIMARY KEY (id, user_id)
        )
    `;

  await sql`
        CREATE TABLE IF NOT EXISTS github_tokens (
            user_id     BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            token       TEXT NOT NULL,
            expires_at  TIMESTAMPTZ NOT NULL
        )
    `;

  await sql`
        ALTER TABLE apps
            ADD COLUMN IF NOT EXISTS github_installation_id BIGINT,
            ADD COLUMN IF NOT EXISTS github_repo_id BIGINT,
            ADD COLUMN IF NOT EXISTS repo_private BOOLEAN NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS auto_deploy BOOLEAN NOT NULL DEFAULT true
    `;

  await sql`CREATE INDEX IF NOT EXISTS apps_github_repo_idx ON apps (github_repo_id)`;

  await sql`
        CREATE TABLE IF NOT EXISTS api_keys (
            user_id       BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            key_hash      TEXT UNIQUE NOT NULL,
            prefix        TEXT NOT NULL,
            created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
            last_used_at  TIMESTAMPTZ
        )
    `;

  await sql`ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS id TEXT`;
  await sql`ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT 'Default'`;
  await sql`
        ALTER TABLE api_keys
            ADD COLUMN IF NOT EXISTS scopes TEXT NOT NULL DEFAULT 'user:dbs,user:apps,user:cdn'
    `;
  await sql`
        UPDATE api_keys
        SET id = substr(md5(random()::text || clock_timestamp()::text || key_hash), 1, 12)
        WHERE id IS NULL
    `;
  await sql`ALTER TABLE api_keys DROP CONSTRAINT IF EXISTS api_keys_pkey`;
  await sql`ALTER TABLE api_keys ALTER COLUMN id SET NOT NULL`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS api_keys_id_idx ON api_keys (id)`;
  await sql`CREATE INDEX IF NOT EXISTS api_keys_user_idx ON api_keys (user_id)`;

  await sql`
        CREATE TABLE IF NOT EXISTS migrations (
            id           TEXT PRIMARY KEY,
            user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            db_id        TEXT REFERENCES databases(id) ON DELETE SET NULL ON UPDATE CASCADE,
            number       INT NOT NULL,
            name         TEXT NOT NULL,
            provider     TEXT NOT NULL,
            engine       TEXT NOT NULL,
            status       TEXT NOT NULL DEFAULT 'running',
            phase        TEXT,
            percent      REAL NOT NULL DEFAULT 0,
            error        TEXT,
            created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
            finished_at  TIMESTAMPTZ
        )
    `;

  await sql`CREATE INDEX IF NOT EXISTS migrations_user_idx ON migrations (user_id, created_at DESC)`;

  await sql`ALTER TABLE users ALTER COLUMN github_id DROP NOT NULL`;
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS primary_provider TEXT NOT NULL DEFAULT 'github'`;

  await sql`
        CREATE TABLE IF NOT EXISTS identities (
            provider     TEXT NOT NULL,
            provider_id  TEXT NOT NULL,
            user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            username     TEXT NOT NULL,
            email        TEXT,
            avatar_url   TEXT,
            created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
            PRIMARY KEY (provider, provider_id)
        )
    `;
  await sql`CREATE INDEX IF NOT EXISTS identities_user_idx ON identities (user_id)`;

  await sql`
        INSERT INTO identities (provider, provider_id, user_id, username, email, avatar_url)
        SELECT 'github', github_id::text, id, username, email, avatar_url FROM users WHERE github_id IS NOT NULL
        ON CONFLICT DO NOTHING
    `;

  await sql`
        CREATE TABLE IF NOT EXISTS codeberg_tokens (
            user_id        BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            access_token   TEXT NOT NULL,
            refresh_token  TEXT,
            expires_at     TIMESTAMPTZ NOT NULL
        )
    `;

  await sql`
        ALTER TABLE apps
            ADD COLUMN IF NOT EXISTS provider TEXT NOT NULL DEFAULT 'github',
            ADD COLUMN IF NOT EXISTS codeberg_repo_id BIGINT,
            ADD COLUMN IF NOT EXISTS webhook_secret TEXT
    `;
  await sql`CREATE INDEX IF NOT EXISTS apps_codeberg_repo_idx ON apps (codeberg_repo_id)`;

  await sql`
        CREATE TABLE IF NOT EXISTS email_log (
            id           BIGSERIAL PRIMARY KEY,
            user_id      BIGINT REFERENCES users(id) ON DELETE CASCADE,
            kind         TEXT NOT NULL,
            recipient    TEXT NOT NULL,
            status       TEXT NOT NULL,
            provider_id  TEXT,
            error        TEXT,
            created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
        )
    `;
  await sql`CREATE INDEX IF NOT EXISTS email_log_user_idx ON email_log (user_id, kind)`;

  await sql`
        CREATE TABLE IF NOT EXISTS ws_retained (
            db_id       TEXT NOT NULL REFERENCES databases(id) ON DELETE CASCADE ON UPDATE CASCADE,
            channel     TEXT NOT NULL,
            data        TEXT NOT NULL,
            updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
            PRIMARY KEY (db_id, channel)
        )
    `;

  await sql`
      CREATE TABLE IF NOT EXISTS referrals (
          id           BIGSERIAL PRIMARY KEY,
          referrer_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          referred_id  BIGINT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
          created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
          CHECK (referrer_id <> referred_id)
      )
  `;
  await sql`CREATE INDEX IF NOT EXISTS referrals_referrer_idx ON referrals (referrer_id, created_at DESC)`;

  await sql`
      CREATE TABLE IF NOT EXISTS referral_clicks (
          referrer_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          day          DATE NOT NULL DEFAULT current_date,
          visitor      TEXT NOT NULL,
          PRIMARY KEY (referrer_id, day, visitor)
      )
  `;

  /* null = never decided, the first time someone opens their Referrals page it becomes true */
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS referral_public BOOLEAN`;
}
