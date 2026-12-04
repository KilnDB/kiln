import { API } from "../auth.svelte";

export type Method = "get" | "post" | "patch" | "delete";

export type Scope = "user:dbs" | "user:apps" | "user:cdn";

export type Param = {
  name: string;
  in: "path" | "query";
  description: string;
  required?: boolean;
  example?: string;
  type?: "string" | "integer";
};

export type Body = {
  contentType: "application/json" | "multipart/form-data";
  description?: string;
  examples: { name: string; value: unknown }[];
};

export type ApiResponse = {
  status: number;
  description: string;
  example?: unknown;
};

export type Operation = {
  id: string;
  method: Method;
  path: string;
  tag: string;
  summary: string;
  description?: string;
  auth: "none" | "session" | "any";
  scope?: Scope;
  dbKey?: boolean;
  parameters?: Param[];
  body?: Body;
  responses: ApiResponse[];
  noTry?: boolean;
};

export const tags = [
  {
    name: "Auth",
    description: "Log in with GitHub or Codeberg and check your session.",
  },
  {
    name: "Account",
    description:
      "Your details, connected logins and sessions. These only accept your login session, not API keys.",
  },
  {
    name: "API keys",
    description:
      "Up to 10 keys, each with its own scopes. These routes only accept your login session, so a key can never create or revoke keys.",
  },
  {
    name: "Usage",
    description:
      "What your plan allows, what you've used, and your rate limits.",
  },
  {
    name: "Databases",
    description:
      "PostgreSQL, MySQL, MongoDB, Redis, ClickHouse and SQLite, each in its own container, owned by the account that created it.",
  },
  {
    name: "Sharing",
    description: "Invite people to a database as members or managers.",
  },
  {
    name: "Access",
    description:
      "Database keys, and which websites may call the query endpoint from a browser.",
  },
  {
    name: "Notifications",
    description: "Send a database's activity to a Discord channel.",
  },
  {
    name: "Migration",
    description: "Copy a database over from Railway.",
  },
  {
    name: "Apps",
    description:
      "Containers built from a GitHub or Codeberg repo, their settings, logs and custom domains.",
  },
  {
    name: "Repositories",
    description: "List the GitHub and Codeberg repos you've connected.",
  },
  {
    name: "CDN",
    description: "Upload files and get links to every size.",
  },
  { name: "Health", description: "Is the API up?" },
];

const R401: ApiResponse = {
  status: 401,
  description: "Not logged in or invalid API key",
  example: { error: "Unauthorized" },
};
const R403: ApiResponse = {
  status: 403,
  description: "Request came from a disallowed origin",
  example: { error: "Forbidden" },
};
const R404: ApiResponse = {
  status: 404,
  description: "Not found, or it isn't yours",
  example: { error: "Not found" },
};
const R429: ApiResponse = {
  status: 429,
  description: "Too many requests, wait `retry_after` seconds",
  example: {
    error: "Too many requests. Try again in 12 seconds.",
    retry_after: 12,
  },
};
const scopeError = (scope: Scope): ApiResponse => ({
  status: 403,
  description: `An API key without the ${scope} scope`,
  example: { error: `This API key doesn't have the ${scope} scope`, scope },
});

const needs = (scope: Scope, text = "") =>
  `${text}${text ? " " : ""}With an API key this needs the \`${scope}\` scope.`;

const db = {
  id: "a1b2c3d4e5",
  name: "my-app-db",
  type: "postgres",
  status: "running",
  port: 24817,
  created_at: "2026-10-15T19:21:12.000Z",
  role: "owner",
  owner: "itsbr0dyy",
};

const dbWithSecrets = {
  ...db,
  username: "kiln",
  password: "Xk3p9sQ2vLw8Zr1TnB4yHc7J",
  connection: "postgres://kiln:Xk3p9sQ2vLw8Zr1TnB4yHc7J@your-host:24817/kiln",
};

const user = {
  id: "1",
  github_id: "12345678",
  username: "itsbr0dyy",
  name: "Brody",
  email: null,
  avatar_url: "https://avatars.githubusercontent.com/u/12345678?v=4",
  role: null,
  tos_accepted: true,
};

const account = {
  username: "itsbr0dyy",
  name: "Brody",
  email: "brody@example.com",
  avatar_url: "https://avatars.githubusercontent.com/u/12345678?v=4",
  role: null,
  github_id: "12345678",
  created_at: "2026-10-14T19:21:12.000Z",
  sessions: 2,
  primary_provider: "github",
  identities: [
    {
      provider: "github",
      username: "itsbr0dyy",
      linked_at: "2026-10-14T19:21:12.000Z",
    },
    {
      provider: "codeberg",
      username: "itsbr0dyy",
      linked_at: "2026-11-25T08:02:41.000Z",
    },
  ],
};

const keyInfo = {
  id: "a1b2c3d4e5f6",
  name: "deploy script",
  prefix: "kiln_AbCdEf",
  scopes: ["user:apps"],
  created_at: "2026-11-25T19:21:12.000Z",
  last_used_at: null,
};

const app = {
  id: "0123456789abcdef",
  name: "my-bot",
  slug: "my-bot",
  repo_url: "https://github.com/you/your-app",
  repo_ref: "main",
  created_at: "2026-11-01T19:21:12.000Z",
  github: true,
  needs_github: false,
  private: false,
  auto_deploy: true,
  provider: "github",
  codeberg: false,
  status: "running",
  url: "https://my-bot.kilndb.com",
};

const appDetail = {
  ...app,
  error: null,
  config: { port: 3000 },
  exitCode: null,
  commit: "9f2c4a1e7b3d",
};

const imageId = "9f2c4a1e7b3d4c58a0e6f1b2c3d4e5f6";

const image = {
  id: imageId,
  variants: {
    thumb: {
      url: "https://cdn.example.com/9f2c…/thumb.webp",
      width: 320,
      height: 180,
      bytes: 9120,
    },
    large: {
      url: "https://cdn.example.com/9f2c…/large.webp",
      width: 1920,
      height: 1080,
      bytes: 140233,
    },
  },
  created_at: "2026-10-15T19:21:12.000Z",
};

const repo = {
  id: 456,
  full_name: "you/your-app",
  html_url: "https://github.com/you/your-app",
  private: false,
  default_branch: "main",
  pushed_at: "2026-11-20T10:00:00.000Z",
};

const migration = {
  id: "a1b2c3d4e5f6",
  name: "Railway Migration #1",
  engine: "postgres",
  status: "running",
  phase: "Copying your data",
  percent: 42.5,
  detail: "310.4 MB copied",
  error: null,
  warnings: 0,
  database_id: "a1b2c3d4e5",
};

const idParam: Param = {
  name: "id",
  in: "path",
  description: "Database id",
  example: "a1b2c3d4e5",
};

const appIdParam: Param = {
  name: "id",
  in: "path",
  description: "App id (16 hex characters)",
  example: "0123456789abcdef",
};

const rangeParam: Param = {
  name: "range",
  in: "query",
  description: "1h, 6h, 24h or 7d, default 1h",
  example: "24h",
};

export const operations: Operation[] = [
  {
    id: "health",
    method: "get",
    path: "/health",
    tag: "Health",
    summary: "Health check",
    auth: "none",
    responses: [
      { status: 200, description: "The API is up", example: { ok: true } },
    ],
  },
  {
    id: "auth-providers",
    method: "get",
    path: "/auth/providers",
    tag: "Auth",
    summary: "Which logins exist",
    description: "The login services this server has set up.",
    auth: "none",
    responses: [
      {
        status: 200,
        description: "Available logins",
        example: { providers: ["github", "codeberg"] },
      },
    ],
  },
  {
    id: "auth-github",
    method: "get",
    path: "/auth/github",
    tag: "Auth",
    summary: "Start GitHub login",
    description:
      "Redirects to GitHub, then back to the site with a session cookie. Open it in the browser, it isn't meant to be called with fetch. Add `?link=1` while logged in to connect GitHub to your account instead.",
    auth: "none",
    noTry: true,
    responses: [{ status: 302, description: "Redirect to GitHub" }],
  },
  {
    id: "auth-codeberg",
    method: "get",
    path: "/auth/codeberg",
    tag: "Auth",
    summary: "Start Codeberg login",
    description:
      "Redirects to Codeberg, then back to the site with a session cookie. Open it in the browser. Add `?link=1` while logged in to connect Codeberg to your account, or `?repos=1` to also give Kiln read access to your Codeberg repos.",
    auth: "none",
    noTry: true,
    responses: [{ status: 302, description: "Redirect to Codeberg" }],
  },
  {
    id: "auth-me",
    method: "get",
    path: "/auth/me",
    tag: "Auth",
    summary: "Current user",
    auth: "session",
    responses: [
      { status: 200, description: "The logged-in user", example: { user } },
      R401,
    ],
  },
  {
    id: "auth-accept-terms",
    method: "post",
    path: "/auth/accept-terms",
    tag: "Auth",
    summary: "Accept the Terms",
    description:
      "Records that you accept the current Terms and Privacy Policy. Until you do, most routes answer with an error that asks you to accept.",
    auth: "session",
    responses: [
      {
        status: 200,
        description: "Accepted",
        example: { tos_accepted: true },
      },
      R401,
    ],
  },
  {
    id: "auth-logout",
    method: "post",
    path: "/auth/logout",
    tag: "Auth",
    summary: "Log out",
    description: "Deletes the session and clears the cookie.",
    auth: "session",
    responses: [
      { status: 200, description: "Logged out", example: { ok: true } },
    ],
  },
  {
    id: "account-get",
    method: "get",
    path: "/account",
    tag: "Account",
    summary: "Your account",
    description:
      "Your details, your connected logins, which one your profile comes from, and how many sessions are open.",
    auth: "session",
    responses: [
      { status: 200, description: "The account", example: { account } },
      R401,
    ],
  },
  {
    id: "account-disconnect",
    method: "delete",
    path: "/account/identities/{provider}",
    tag: "Account",
    summary: "Disconnect a login",
    description:
      "Removes GitHub or Codeberg from your account. It's refused if it's your only login. Disconnecting GitHub also forgets your GitHub App connection.",
    auth: "session",
    noTry: true,
    parameters: [
      {
        name: "provider",
        in: "path",
        description: "github or codeberg",
        example: "codeberg",
      },
    ],
    responses: [
      { status: 204, description: "Disconnected" },
      {
        status: 400,
        description: "It's your only way to log in",
        example: {
          error: "It's your only way to log in, connect another one first",
        },
      },
      R404,
      R401,
    ],
  },
  {
    id: "account-sign-out-everywhere",
    method: "post",
    path: "/account/sign-out-everywhere",
    tag: "Account",
    summary: "Sign out everywhere",
    description:
      "Ends every session, including this one, and forgets your stored GitHub token. API keys keep working.",
    auth: "session",
    noTry: true,
    responses: [
      { status: 204, description: "Signed out of every device" },
      R401,
    ],
  },
  {
    id: "apikeys-list",
    method: "get",
    path: "/auth/api-keys",
    tag: "API keys",
    summary: "List your API keys",
    description:
      "Names, scopes and when each was last used. The keys themselves are never shown again. `scopes` lists what a key can be given.",
    auth: "session",
    responses: [
      {
        status: 200,
        description: "Your keys",
        example: {
          keys: [keyInfo],
          scopes: [
            {
              id: "user:dbs",
              label: "Databases",
              description: "Create, manage, share and query your databases",
            },
            {
              id: "user:apps",
              label: "Apps",
              description:
                "Create, deploy and manage your apps, their settings and domains",
            },
            {
              id: "user:cdn",
              label: "CDN",
              description: "Upload, list and delete your CDN files",
            },
          ],
          max: 10,
        },
      },
      R401,
    ],
  },
  {
    id: "apikeys-create",
    method: "post",
    path: "/auth/api-keys",
    tag: "API keys",
    summary: "Create an API key",
    description:
      "Choose a name and at least one scope: `user:dbs`, `user:apps` or `user:cdn`. The key is in this response only, and only a fingerprint is stored. Up to 10 keys.",
    auth: "session",
    noTry: true,
    body: {
      contentType: "application/json",
      examples: [
        {
          name: "Apps only",
          value: { name: "deploy script", scopes: ["user:apps"] },
        },
        {
          name: "Everything",
          value: {
            name: "my laptop",
            scopes: ["user:dbs", "user:apps", "user:cdn"],
          },
        },
      ],
    },
    responses: [
      {
        status: 201,
        description: "Created",
        example: { key: { ...keyInfo, secret: "kiln_x7Qm2pK9…" } },
      },
      {
        status: 400,
        description: "Missing name or scope, or too many keys",
        example: {
          error: "Pick at least one scope: user:dbs, user:apps, user:cdn",
        },
      },
      R401,
    ],
  },
  {
    id: "apikeys-delete",
    method: "delete",
    path: "/auth/api-keys/{id}",
    tag: "API keys",
    summary: "Revoke an API key",
    description: "Anything using the key stops working straight away.",
    auth: "session",
    noTry: true,
    parameters: [
      {
        name: "id",
        in: "path",
        description: "Key id (12 hex characters)",
        example: "a1b2c3d4e5f6",
      },
    ],
    responses: [{ status: 204, description: "Revoked" }, R404, R401],
  },
  {
    id: "usage",
    method: "get",
    path: "/usage",
    tag: "Usage",
    summary: "Plan and usage",
    description:
      "Your plan, your limits and how much you've used. A limit of `null` means unlimited. Works with any API key.",
    auth: "any",
    responses: [
      {
        status: 200,
        description: "Plan, limits and usage",
        example: {
          plan: "default",
          limits: { databases: 5, apps: 3, cdn_bytes: 1073741824 },
          usage: { databases: 2, apps: 1, cdn_bytes: 5230441 },
        },
      },
      R401,
    ],
  },
  {
    id: "referrals",
    method: "get",
    path: "/referrals",
    tag: "Account",
    summary: "Your referrals",
    description:
      "Your referral link, how many people opened it (once per person per day), how many signed up through it, and who. Works with any API key.",
    auth: "any",
    responses: [
      {
        status: 200,
        description: "Your link and numbers",
        example: {
          link: "https://kilndb.com/r/1",
          clicks: 12,
          signups: 3,
          referrals: [
            {
              username: "newfriend",
              avatar_url: "https://avatars.githubusercontent.com/u/1?v=4",
              joined_at: "2026-12-01T10:00:00.000Z",
            },
          ],
        },
      },
      R401,
    ],
  },
  {
    id: "rate-limits",
    method: "get",
    path: "/rate-limits",
    tag: "Usage",
    summary: "Your rate limits",
    description:
      "Where you stand on each per-minute limit. Asking doesn't use any of it up. Works with any API key.",
    auth: "any",
    responses: [
      {
        status: 200,
        description: "Each limit with what you've used",
        example: {
          window_seconds: 60,
          limits: [
            {
              id: "read",
              label: "Reading",
              description: "Listing and viewing things",
              limit: 240,
              used: 17,
              remaining: 223,
              resets_in: 42,
            },
          ],
        },
      },
      R401,
    ],
  },
  {
    id: "db-list",
    method: "get",
    path: "/db",
    tag: "Databases",
    summary: "List databases",
    description: needs(
      "user:dbs",
      "Includes databases shared with you, with your `role` on each.",
    ),
    auth: "any",
    scope: "user:dbs",
    responses: [
      {
        status: 200,
        description: "Your databases (no secrets)",
        example: { databases: [db] },
      },
      scopeError("user:dbs"),
      R401,
    ],
  },
  {
    id: "db-get",
    method: "get",
    path: "/db/{id}",
    tag: "Databases",
    summary: "Get a database",
    description: needs(
      "user:dbs",
      "Includes the username, password and connection string.",
    ),
    auth: "any",
    scope: "user:dbs",
    parameters: [idParam],
    responses: [
      {
        status: 200,
        description: "The database",
        example: { database: dbWithSecrets },
      },
      R404,
      R401,
    ],
  },
  {
    id: "db-create",
    method: "post",
    path: "/db/create",
    tag: "Databases",
    summary: "Create a database",
    description: needs(
      "user:dbs",
      "Starts a new container with a generated id. Types: postgres, mysql, mongo, redis, clickhouse, sqlite. SQLite runs libSQL and is only reachable from the server for now, use the query endpoint. MySQL and ClickHouse can take a minute to be ready. Counts toward your database limit.",
    ),
    auth: "any",
    scope: "user:dbs",
    body: {
      contentType: "application/json",
      examples: [
        { name: "Postgres", value: { name: "my-app-db", type: "postgres" } },
        { name: "MySQL", value: { name: "shop", type: "mysql" } },
        { name: "Redis", value: { name: "cache", type: "redis" } },
        { name: "Mongo", value: { name: "docs", type: "mongo" } },
        { name: "ClickHouse", value: { name: "events", type: "clickhouse" } },
        { name: "SQLite", value: { name: "notes", type: "sqlite" } },
      ],
    },
    responses: [
      {
        status: 201,
        description: "Created and running",
        example: { database: dbWithSecrets },
      },
      {
        status: 400,
        description: "Invalid name or type, or you're at your limit",
        example: {
          error:
            "type must be one of: redis, postgres, sqlite, mongo, mysql, clickhouse",
        },
      },
      {
        status: 409,
        description: "Name already used",
        example: { error: "You already have a database with that name" },
      },
      {
        status: 502,
        description: "The container failed to start",
        example: { error: "Failed to start database", detail: "…" },
      },
      R429,
      R401,
    ],
  },
  {
    id: "db-edit",
    method: "patch",
    path: "/db/{id}/edit",
    tag: "Databases",
    summary: "Rename or change id",
    description: needs(
      "user:dbs",
      "Send `name`, `id`, or both. Ids are 3-32 characters: a-z, 0-9 and dashes. Owners and managers only.",
    ),
    auth: "any",
    scope: "user:dbs",
    parameters: [idParam],
    body: {
      contentType: "application/json",
      examples: [
        { name: "Rename", value: { name: "renamed-db" } },
        { name: "Change id", value: { id: "my-new-id" } },
      ],
    },
    responses: [
      {
        status: 200,
        description: "Updated database",
        example: { database: dbWithSecrets },
      },
      {
        status: 400,
        description: "Invalid name or id",
        example: { error: "Invalid name" },
      },
      {
        status: 409,
        description: "Name or id already taken",
        example: { error: "That id is already taken" },
      },
      R404,
      R401,
    ],
  },
  {
    id: "db-delete",
    method: "delete",
    path: "/db/{id}/delete",
    tag: "Databases",
    summary: "Delete a database",
    description: needs(
      "user:dbs",
      "Removes the container and its data permanently. Owners only.",
    ),
    auth: "any",
    scope: "user:dbs",
    noTry: true,
    parameters: [idParam],
    responses: [
      { status: 204, description: "Deleted" },
      {
        status: 502,
        description: "Container removal failed",
        example: { error: "Container removal failed", detail: "…" },
      },
      R404,
      R401,
    ],
  },
  {
    id: "db-restart",
    method: "post",
    path: "/db/{id}/restart",
    tag: "Databases",
    summary: "Restart",
    description: needs("user:dbs"),
    auth: "any",
    scope: "user:dbs",
    parameters: [idParam],
    responses: [
      {
        status: 200,
        description: "Restarted",
        example: { id: "a1b2c3d4e5", status: "running" },
      },
      R404,
      R401,
    ],
  },
  {
    id: "db-pause",
    method: "post",
    path: "/db/{id}/pause",
    tag: "Databases",
    summary: "Pause",
    description: needs("user:dbs", "Stops the container. Data is kept."),
    auth: "any",
    scope: "user:dbs",
    parameters: [idParam],
    responses: [
      {
        status: 200,
        description: "Paused",
        example: { id: "a1b2c3d4e5", status: "paused" },
      },
      R404,
      R401,
    ],
  },
  {
    id: "db-start",
    method: "post",
    path: "/db/{id}/start",
    tag: "Databases",
    summary: "Start",
    description: needs("user:dbs"),
    auth: "any",
    scope: "user:dbs",
    parameters: [idParam],
    responses: [
      {
        status: 200,
        description: "Started",
        example: { id: "a1b2c3d4e5", status: "running" },
      },
      R404,
      R401,
    ],
  },
  {
    id: "db-query",
    method: "post",
    path: "/db/{id}/query",
    tag: "Databases",
    summary: "Run a query",
    description: needs(
      "user:dbs",
      "Talks to the database for you. The body depends on the type. SQL types (PostgreSQL, MySQL, SQLite) take `sql` and optional `params`, ClickHouse takes `sql`. Redis takes one `command` array (SHUTDOWN, CONFIG, DEBUG, MODULE, REPLICAOF, SLAVEOF, MONITOR, SUBSCRIBE, PSUBSCRIBE, SAVE and BGSAVE are blocked). Mongo takes `collection` and `op` (find, insertOne, insertMany, updateOne, updateMany, deleteOne, deleteMany, countDocuments, aggregate) plus `filter`, `document`, `documents`, `update`, `pipeline`, `sort` or `limit`. Queries time out after 15s and return at most 1000 rows. The database must be running. A database key (`kilndb_…`) works here too, and websites on the database's allowed origins can call it from a browser.",
    ),
    auth: "any",
    scope: "user:dbs",
    dbKey: true,
    parameters: [idParam],
    body: {
      contentType: "application/json",
      examples: [
        {
          name: "Postgres",
          value: { sql: "SELECT * FROM users WHERE id = $1", params: [1] },
        },
        {
          name: "MySQL",
          value: { sql: "SELECT * FROM orders WHERE id = ?", params: [1] },
        },
        {
          name: "SQLite",
          value: {
            sql: "INSERT INTO notes (body) VALUES (?)",
            params: ["hello"],
          },
        },
        { name: "ClickHouse", value: { sql: "SELECT count() FROM events" } },
        { name: "Redis", value: { command: ["SET", "greeting", "hello"] } },
        {
          name: "Mongo",
          value: {
            collection: "users",
            op: "find",
            filter: { age: { $gt: 18 } },
            limit: 50,
          },
        },
      ],
    },
    responses: [
      {
        status: 200,
        description: "Result (shape depends on the type, this is Postgres)",
        example: {
          rows: [{ id: 1, name: "Brody" }],
          count: 1,
          truncated: false,
        },
      },
      {
        status: 400,
        description: "Bad request or the query failed",
        example: {
          error: "Query failed",
          detail: 'relation "users" does not exist',
        },
      },
      {
        status: 409,
        description: "Database isn't running",
        example: { error: "Database is paused" },
      },
      R429,
      R404,
      R401,
    ],
  },
  {
    id: "db-metrics",
    method: "get",
    path: "/db/{id}/metrics",
    tag: "Databases",
    summary: "Database metrics",
    description: needs(
      "user:dbs",
      "CPU and memory over time, one point per step. Samples are kept for 7 days.",
    ),
    auth: "any",
    scope: "user:dbs",
    parameters: [idParam, rangeParam],
    responses: [
      {
        status: 200,
        description: "The series",
        example: {
          range: "1h",
          step: 60,
          times: [1764000000, 1764000060],
          series: { cpu: [3.2, 4.1], mem: [51200000, 51300000] },
        },
      },
      {
        status: 400,
        description: "Unknown range",
        example: { error: "range must be 1h, 6h, 24h or 7d" },
      },
      R404,
      R401,
    ],
  },
  {
    id: "db-ws",
    method: "get",
    path: "/db/{id}/ws",
    tag: "Databases",
    summary: "Realtime WebSocket",
    description: needs(
      "user:dbs",
      'Upgrades to a WebSocket. Send `{type:"auth", key}` first (a `kilndb_` database key, or a `kiln_` account key), or send the key in an `Authorization` header. Then `subscribe`, `publish` (optionally with `retain`), `query` (with `body` as for the query endpoint) and `ping`. Messages from others arrive as `{type:"message", channel, data, from, ts}`. Websites must be on the database\'s allowed origins. Not available from the try-it box.',
    ),
    auth: "any",
    scope: "user:dbs",
    dbKey: true,
    noTry: true,
    parameters: [idParam],
    responses: [
      { status: 101, description: "Switched to a WebSocket" },
      {
        status: 403,
        description: "This website isn't on the allowed origins",
        example: { error: "This website isn't allowed to use this database" },
      },
      R404,
      R401,
    ],
  },
  {
    id: "sharing-get",
    method: "get",
    path: "/db/{id}/sharing",
    tag: "Sharing",
    summary: "Who has access",
    description: needs(
      "user:dbs",
      "The owner, the members and the open invites. Owners and managers only.",
    ),
    auth: "any",
    scope: "user:dbs",
    parameters: [idParam],
    responses: [
      {
        status: 200,
        description: "People and invites",
        example: {
          owner: { id: "1", username: "itsbr0dyy" },
          members: [
            {
              user_id: "7",
              username: "friend",
              avatar_url: null,
              role: "member",
              created_at: "2026-11-01T19:21:12.000Z",
            },
          ],
          invites: [
            {
              id: "a1b2c3d4",
              created_at: "2026-11-20T10:00:00.000Z",
              expires_at: "2026-11-27T10:00:00.000Z",
              created_by: "itsbr0dyy",
            },
          ],
        },
      },
      R404,
      R401,
    ],
  },
  {
    id: "sharing-invite",
    method: "post",
    path: "/db/{id}/invites",
    tag: "Sharing",
    summary: "Create an invite link",
    description: needs(
      "user:dbs",
      "The link works once and expires after 7 days. It's only shown here. A database can be shared with up to 10 people, counting open invites.",
    ),
    auth: "any",
    scope: "user:dbs",
    parameters: [idParam],
    responses: [
      {
        status: 201,
        description: "The invite",
        example: {
          invite: {
            id: "a1b2c3d4",
            url: "https://kilndb.com/join/kilninv_…",
            expires_at: "2026-11-27T10:00:00.000Z",
          },
        },
      },
      {
        status: 400,
        description: "Already shared with the most people",
        example: {
          error:
            "A database can be shared with up to 10 people, revoke an invite or remove someone first",
        },
      },
      R404,
      R401,
    ],
  },
  {
    id: "sharing-revoke-invite",
    method: "delete",
    path: "/db/{id}/invites/{inviteId}",
    tag: "Sharing",
    summary: "Revoke an invite",
    description: needs(
      "user:dbs",
      "The owner can revoke any invite, a manager only their own.",
    ),
    auth: "any",
    scope: "user:dbs",
    noTry: true,
    parameters: [
      idParam,
      {
        name: "inviteId",
        in: "path",
        description: "Invite id",
        example: "a1b2c3d4",
      },
    ],
    responses: [{ status: 204, description: "Revoked" }, R404, R401],
  },
  {
    id: "sharing-promote",
    method: "patch",
    path: "/db/{id}/members/{userId}",
    tag: "Sharing",
    summary: "Promote a member",
    description: needs(
      "user:dbs",
      "Owner only. The only change is member to manager, and it happens once.",
    ),
    auth: "any",
    scope: "user:dbs",
    noTry: true,
    parameters: [
      idParam,
      {
        name: "userId",
        in: "path",
        description: "The person's user id",
        example: "7",
      },
    ],
    body: {
      contentType: "application/json",
      examples: [{ name: "Promote", value: { role: "manager" } }],
    },
    responses: [
      {
        status: 200,
        description: "Promoted",
        example: { ok: true, role: "manager" },
      },
      {
        status: 409,
        description: "Already promoted",
        example: {
          error: "They've already been promoted, promotion only happens once",
        },
      },
      R404,
      R401,
    ],
  },
  {
    id: "sharing-remove",
    method: "delete",
    path: "/db/{id}/members/{userId}",
    tag: "Sharing",
    summary: "Remove someone, or leave",
    description: needs(
      "user:dbs",
      "The owner removes anyone. Everyone else can only remove themselves, use `me` as the user id to leave.",
    ),
    auth: "any",
    scope: "user:dbs",
    noTry: true,
    parameters: [
      idParam,
      {
        name: "userId",
        in: "path",
        description: "User id, or `me`",
        example: "me",
      },
    ],
    responses: [{ status: 204, description: "Removed" }, R404, R401],
  },
  {
    id: "invite-get",
    method: "get",
    path: "/invites/{token}",
    tag: "Sharing",
    summary: "Look at an invite",
    description:
      "What an invite link is for, so you can see it before accepting. No login needed.",
    auth: "none",
    parameters: [
      {
        name: "token",
        in: "path",
        description: "The invite token from the link",
        example: "kilninv_…",
      },
    ],
    responses: [
      {
        status: 200,
        description: "The invite",
        example: {
          invite: {
            database: "my-app-db",
            type: "postgres",
            invited_by: "itsbr0dyy",
            expires_at: "2026-11-27T10:00:00.000Z",
          },
        },
      },
      {
        status: 404,
        description: "Expired, used, or wrong",
        example: { error: "This invite link doesn't work anymore" },
      },
    ],
  },
  {
    id: "invite-accept",
    method: "post",
    path: "/invites/{token}/accept",
    tag: "Sharing",
    summary: "Accept an invite",
    description: needs(
      "user:dbs",
      "You become a member of the database. The link is used up.",
    ),
    auth: "any",
    scope: "user:dbs",
    noTry: true,
    parameters: [
      {
        name: "token",
        in: "path",
        description: "The invite token from the link",
        example: "kilninv_…",
      },
    ],
    responses: [
      {
        status: 409,
        description: "You already have access",
        example: { error: "You already have access to this database" },
      },
      R404,
      R401,
    ],
  },
  {
    id: "keys-list",
    method: "get",
    path: "/db/{id}/keys",
    tag: "Access",
    summary: "List database keys",
    description: needs(
      "user:dbs",
      "Database keys belong to one database and are made for running queries. Owners and managers only.",
    ),
    auth: "any",
    scope: "user:dbs",
    parameters: [idParam],
    responses: [
      {
        status: 200,
        description: "The keys (never the secrets)",
        example: {
          keys: [
            {
              id: "a1b2c3d4e5f6",
              name: "website",
              prefix: "kilndb_AbCd",
              created_at: "2026-11-20T10:00:00.000Z",
              last_used_at: null,
            },
          ],
        },
      },
      R404,
      R401,
    ],
  },
  {
    id: "keys-create",
    method: "post",
    path: "/db/{id}/keys",
    tag: "Access",
    summary: "Create a database key",
    description: needs(
      "user:dbs",
      "Owner only. The key is only in this response. Up to 10 keys per database.",
    ),
    auth: "any",
    scope: "user:dbs",
    noTry: true,
    parameters: [idParam],
    body: {
      contentType: "application/json",
      examples: [{ name: "Basic", value: { name: "website" } }],
    },
    responses: [
      {
        status: 201,
        description: "Created",
        example: {
          key: {
            id: "a1b2c3d4e5f6",
            name: "website",
            prefix: "kilndb_AbCd",
            created_at: "2026-11-20T10:00:00.000Z",
            secret: "kilndb_AbCd…",
          },
        },
      },
      R404,
      R401,
    ],
  },
  {
    id: "keys-delete",
    method: "delete",
    path: "/db/{id}/keys/{keyId}",
    tag: "Access",
    summary: "Delete a database key",
    description: needs("user:dbs", "Owner only."),
    auth: "any",
    scope: "user:dbs",
    noTry: true,
    parameters: [
      idParam,
      {
        name: "keyId",
        in: "path",
        description: "Key id",
        example: "a1b2c3d4e5f6",
      },
    ],
    responses: [{ status: 204, description: "Deleted" }, R404, R401],
  },
  {
    id: "origins-get",
    method: "get",
    path: "/db/{id}/origins",
    tag: "Access",
    summary: "Allowed origins",
    description: needs(
      "user:dbs",
      "Websites that may call the query endpoint from a browser.",
    ),
    auth: "any",
    scope: "user:dbs",
    parameters: [idParam],
    responses: [
      {
        status: 200,
        description: "The list",
        example: { origins: ["https://itsbr0dyy.dev"] },
      },
      R404,
      R401,
    ],
  },
  {
    id: "origins-set",
    method: "patch",
    path: "/db/{id}/origins",
    tag: "Access",
    summary: "Set allowed origins",
    description: needs(
      "user:dbs",
      "Replaces the whole list. Owner only. An origin is a site's address without a path, like `https://example.com` or `http://localhost:3000`.",
    ),
    auth: "any",
    scope: "user:dbs",
    parameters: [idParam],
    body: {
      contentType: "application/json",
      examples: [
        {
          name: "Two sites",
          value: {
            origins: ["https://itsbr0dyy.dev", "http://localhost:3000"],
          },
        },
      ],
    },
    responses: [
      {
        status: 200,
        description: "Saved",
        example: {
          origins: ["https://itsbr0dyy.dev", "http://localhost:3000"],
        },
      },
      {
        status: 400,
        description: "Not a valid origin",
        example: { error: "That isn't a valid origin" },
      },
      R404,
      R401,
    ],
  },
  {
    id: "webhook-get",
    method: "get",
    path: "/db/{id}/webhook",
    tag: "Notifications",
    summary: "Discord webhook",
    description: needs(
      "user:dbs",
      "Whether a webhook is set. The URL is only ever shown masked. Owner only.",
    ),
    auth: "any",
    scope: "user:dbs",
    parameters: [idParam],
    responses: [
      {
        status: 200,
        description: "The webhook, or null",
        example: {
          webhook: { preview: "discord.com/api/webhooks/1234…/••••" },
        },
      },
      R404,
      R401,
    ],
  },
  {
    id: "webhook-set",
    method: "post",
    path: "/db/{id}/webhook",
    tag: "Notifications",
    summary: "Set the Discord webhook",
    description: needs(
      "user:dbs",
      "Sends a test message and only saves the webhook if Discord accepts it. Owner only.",
    ),
    auth: "any",
    scope: "user:dbs",
    noTry: true,
    parameters: [idParam],
    body: {
      contentType: "application/json",
      examples: [
        {
          name: "Basic",
          value: { url: "https://discord.com/api/webhooks/123/abc" },
        },
      ],
    },
    responses: [
      {
        status: 200,
        description: "Saved",
        example: {
          webhook: { preview: "discord.com/api/webhooks/1234…/••••" },
        },
      },
      {
        status: 400,
        description: "Not a Discord webhook, or Discord refused it",
        example: {
          error:
            "That doesn't look like a Discord webhook URL (https://discord.com/api/webhooks/…)",
        },
      },
      R404,
      R401,
    ],
  },
  {
    id: "webhook-test",
    method: "post",
    path: "/db/{id}/webhook/test",
    tag: "Notifications",
    summary: "Send a test message",
    description: needs("user:dbs", "Owner only."),
    auth: "any",
    scope: "user:dbs",
    noTry: true,
    parameters: [idParam],
    responses: [
      { status: 200, description: "Sent", example: { ok: true } },
      {
        status: 400,
        description: "No webhook, or it no longer exists",
        example: { error: "No webhook set" },
      },
      R404,
      R401,
    ],
  },
  {
    id: "webhook-delete",
    method: "delete",
    path: "/db/{id}/webhook",
    tag: "Notifications",
    summary: "Remove the Discord webhook",
    description: needs("user:dbs", "Owner only."),
    auth: "any",
    scope: "user:dbs",
    noTry: true,
    parameters: [idParam],
    responses: [{ status: 204, description: "Removed" }, R404, R401],
  },
  {
    id: "migration-inspect",
    method: "post",
    path: "/migrations/inspect",
    tag: "Migration",
    summary: "Check a Railway database",
    description: needs(
      "user:dbs",
      "Checks that the address is a Railway one and the database is online, and reports what's in it. Nothing is copied yet. Send the database's public URL (the variable ending in `PUBLIC_URL`). It's used for this one request and not stored. The error's `detail` says which check failed: `type` or `online`.",
    ),
    auth: "any",
    scope: "user:dbs",
    noTry: true,
    body: {
      contentType: "application/json",
      examples: [
        {
          name: "PostgreSQL",
          value: {
            url: "postgresql://postgres:PASSWORD@host.proxy.rlwy.net:12345/railway",
          },
        },
      ],
    },
    responses: [
      {
        status: 200,
        description: "What was found",
        example: {
          source: {
            provider: "railway",
            engine: "postgres",
            version: "16.4",
            major: 16,
            size_bytes: 52428800,
            data_bytes: 41943040,
            items: 12,
            items_label: "tables",
            next_name: "Railway Migration #1",
          },
        },
      },
      {
        status: 400,
        description: "Not a Railway address, or it can't be reached",
        example: {
          error:
            "Only Railway databases can be moved for now, and it has to be the public URL (the address ends in .rlwy.net)",
          detail: "type",
        },
      },
      R429,
      R401,
    ],
  },
  {
    id: "migration-start",
    method: "post",
    path: "/migrations",
    tag: "Migration",
    summary: "Start a Railway migration",
    description: needs(
      "user:dbs",
      "Copies the Railway database into a new Kiln database called `Railway Migration #n`. PostgreSQL, MySQL, MongoDB and Redis are supported, up to 5 GB, and you can run one at a time. Poll `GET /migrations/{id}` for progress. Counts toward your database limit.",
    ),
    auth: "any",
    scope: "user:dbs",
    noTry: true,
    body: {
      contentType: "application/json",
      examples: [
        {
          name: "PostgreSQL",
          value: {
            url: "postgresql://postgres:PASSWORD@host.proxy.rlwy.net:12345/railway",
          },
        },
      ],
    },
    responses: [
      { status: 202, description: "Started", example: { migration } },
      {
        status: 409,
        description:
          "You already have a migration running, or you're at your limit",
        example: {
          error: "You already have a migration running, wait for it to finish",
          detail: "run",
        },
      },
      R429,
      R401,
    ],
  },
  {
    id: "migration-get",
    method: "get",
    path: "/migrations/{id}",
    tag: "Migration",
    summary: "Migration progress",
    description: needs(
      "user:dbs",
      "`status` is `running`, `done` or `failed`. When it's done `database_id` is the new database, and `warnings` counts things that couldn't be copied.",
    ),
    auth: "any",
    scope: "user:dbs",
    parameters: [
      {
        name: "id",
        in: "path",
        description: "Migration id (12 hex characters)",
        example: "a1b2c3d4e5f6",
      },
    ],
    responses: [
      { status: 200, description: "The migration", example: { migration } },
      R404,
      R401,
    ],
  },
  {
    id: "migration-cancel",
    method: "delete",
    path: "/migrations/{id}",
    tag: "Migration",
    summary: "Cancel a migration",
    description: needs(
      "user:dbs",
      "Stops the copy and removes the half-made database.",
    ),
    auth: "any",
    scope: "user:dbs",
    noTry: true,
    parameters: [
      {
        name: "id",
        in: "path",
        description: "Migration id (12 hex characters)",
        example: "a1b2c3d4e5f6",
      },
    ],
    responses: [
      { status: 202, description: "Cancelling" },
      {
        status: 404,
        description: "Nothing running with that id",
        example: { error: "Nothing to cancel" },
      },
      R401,
    ],
  },
  {
    id: "apps-list",
    method: "get",
    path: "/apps",
    tag: "Apps",
    summary: "List apps",
    description: needs("user:apps"),
    auth: "any",
    scope: "user:apps",
    responses: [
      { status: 200, description: "Your apps", example: { apps: [app] } },
      scopeError("user:apps"),
      R401,
    ],
  },
  {
    id: "apps-create",
    method: "post",
    path: "/apps",
    tag: "Apps",
    summary: "Create an app",
    description: needs(
      "user:apps",
      "Creates the app and starts its first deploy. Give a public repo address in `repo` (github.com or codeberg.org), or pick one of your connected repos with `github` (from `GET /github/repos`) or `codeberg` (from `GET /codeberg/repos`). `ref` is an optional branch or tag. Counts toward your app limit.",
    ),
    auth: "any",
    scope: "user:apps",
    body: {
      contentType: "application/json",
      examples: [
        {
          name: "Public repo",
          value: { name: "my-bot", repo: "https://github.com/you/your-app" },
        },
        {
          name: "Public Codeberg repo",
          value: {
            name: "my-bot",
            repo: "https://codeberg.org/you/your-app",
            ref: "main",
          },
        },
        {
          name: "Connected GitHub",
          value: {
            name: "my-bot",
            github: { installationId: "123", repoId: "456", ref: "main" },
          },
        },
        {
          name: "Connected Codeberg",
          value: { name: "my-bot", codeberg: { repoId: "789" } },
        },
      ],
    },
    responses: [
      {
        status: 201,
        description: "Created and deploying",
        example: { app: appDetail },
      },
      {
        status: 400,
        description: "Invalid name or repo, or you're at your limit",
        example: {
          error:
            "Use a public repo URL like https://github.com/owner/repo or https://codeberg.org/owner/repo",
        },
      },
      {
        status: 409,
        description:
          "Name taken, or your GitHub or Codeberg connection expired",
        example: { error: "Your Codeberg connection expired, reconnect it" },
      },
      R429,
      R401,
    ],
  },
  {
    id: "apps-get",
    method: "get",
    path: "/apps/{id}",
    tag: "Apps",
    summary: "Get an app",
    description: needs(
      "user:apps",
      "Includes the latest commit, the config Kiln read, and why it failed if it did.",
    ),
    auth: "any",
    scope: "user:apps",
    parameters: [appIdParam],
    responses: [
      { status: 200, description: "The app", example: { app: appDetail } },
      R404,
      R401,
    ],
  },
  {
    id: "apps-update",
    method: "patch",
    path: "/apps/{id}",
    tag: "Apps",
    summary: "Turn deploy on push on or off",
    description: needs(
      "user:apps",
      "Only for apps from a connected GitHub repo, or hosted on Codeberg. Codeberg apps also need the webhook added in the repo's settings.",
    ),
    auth: "any",
    scope: "user:apps",
    parameters: [appIdParam],
    body: {
      contentType: "application/json",
      examples: [{ name: "Turn on", value: { auto_deploy: true } }],
    },
    responses: [
      { status: 200, description: "Saved", example: { auto_deploy: true } },
      {
        status: 400,
        description: "Not available for this app",
        example: {
          error:
            "Auto-deploy needs a repo linked through GitHub or hosted on Codeberg",
        },
      },
      R404,
      R401,
    ],
  },
  {
    id: "apps-delete",
    method: "delete",
    path: "/apps/{id}",
    tag: "Apps",
    summary: "Delete an app",
    description: needs(
      "user:apps",
      "Removes the container, its image, its logs and its custom domains.",
    ),
    auth: "any",
    scope: "user:apps",
    noTry: true,
    parameters: [appIdParam],
    responses: [{ status: 204, description: "Deleted" }, R404, R401],
  },
  {
    id: "apps-deploy",
    method: "post",
    path: "/apps/{id}/deploy",
    tag: "Apps",
    summary: "Redeploy",
    description: needs(
      "user:apps",
      "Pulls the latest code from the app's branch, rebuilds, and replaces the running container when the build works. Watch it with `GET /apps/{id}/logs`.",
    ),
    auth: "any",
    scope: "user:apps",
    parameters: [appIdParam],
    responses: [
      { status: 202, description: "Deploy started", example: { ok: true } },
      {
        status: 409,
        description: "Reconnect GitHub or Codeberg first",
        example: {
          error:
            "Your Codeberg connection expired. On Create App, choose the Codeberg tab and press Connect Codeberg to reconnect.",
        },
      },
      R429,
      R404,
      R401,
    ],
  },
  {
    id: "apps-start",
    method: "post",
    path: "/apps/{id}/start",
    tag: "Apps",
    summary: "Start",
    description: needs("user:apps"),
    auth: "any",
    scope: "user:apps",
    parameters: [appIdParam],
    responses: [
      { status: 200, description: "Started", example: { app: app } },
      R404,
      R401,
    ],
  },
  {
    id: "apps-stop",
    method: "post",
    path: "/apps/{id}/stop",
    tag: "Apps",
    summary: "Stop",
    description: needs(
      "user:apps",
      "Stops the container. Its data and settings are kept.",
    ),
    auth: "any",
    scope: "user:apps",
    parameters: [appIdParam],
    responses: [
      {
        status: 200,
        description: "Stopped",
        example: { app: { ...app, status: "stopped" } },
      },
      R404,
      R401,
    ],
  },
  {
    id: "apps-restart",
    method: "post",
    path: "/apps/{id}/restart",
    tag: "Apps",
    summary: "Restart",
    description: needs("user:apps"),
    auth: "any",
    scope: "user:apps",
    parameters: [appIdParam],
    responses: [
      { status: 200, description: "Restarted", example: { app: app } },
      R404,
      R401,
    ],
  },
  {
    id: "apps-logs",
    method: "get",
    path: "/apps/{id}/logs",
    tag: "Apps",
    summary: "Logs",
    description: needs(
      "user:apps",
      "`type=build` (the default) is the clone and build. `type=run` is your app's own output.",
    ),
    auth: "any",
    scope: "user:apps",
    parameters: [
      appIdParam,
      {
        name: "type",
        in: "query",
        description: "build or run",
        example: "run",
      },
    ],
    responses: [
      {
        status: 200,
        description: "The log",
        example: { log: "Cloning https://github.com/you/your-app…\n" },
      },
      R404,
      R401,
    ],
  },
  {
    id: "apps-env-get",
    method: "get",
    path: "/apps/{id}/env",
    tag: "Apps",
    summary: "List variables",
    description: needs(
      "user:apps",
      "Names only, values are encrypted and never sent back.",
    ),
    auth: "any",
    scope: "user:apps",
    parameters: [appIdParam],
    responses: [
      {
        status: 200,
        description: "The variable names",
        example: { env: ["DATABASE_URL", "API_TOKEN"] },
      },
      R404,
      R401,
    ],
  },
  {
    id: "apps-env-set",
    method: "patch",
    path: "/apps/{id}/env",
    tag: "Apps",
    summary: "Set or remove variables",
    description: needs(
      "user:apps",
      "Send `set` (names to values) and/or `remove` (a list of names). Changes apply on the next deploy. Up to 50 variables of up to 4096 characters, `PORT` and names starting with `KILN_` are reserved.",
    ),
    auth: "any",
    scope: "user:apps",
    parameters: [appIdParam],
    body: {
      contentType: "application/json",
      examples: [
        {
          name: "Set and remove",
          value: {
            set: { DATABASE_URL: "postgres://…" },
            remove: ["OLD_TOKEN"],
          },
        },
      ],
    },
    responses: [
      {
        status: 200,
        description: "Saved",
        example: { env: ["DATABASE_URL"] },
      },
      {
        status: 400,
        description: "Invalid name or value, or too many variables",
        example: { error: "PORT isn't a valid variable name" },
      },
      R404,
      R401,
    ],
  },
  {
    id: "apps-metrics",
    method: "get",
    path: "/apps/{id}/metrics",
    tag: "Apps",
    summary: "App metrics",
    description: needs(
      "user:apps",
      "Requests and errors per minute, response time, bandwidth, CPU and memory with their limits. Samples are kept for 7 days.",
    ),
    auth: "any",
    scope: "user:apps",
    parameters: [appIdParam, rangeParam],
    responses: [
      {
        status: 200,
        description: "The series",
        example: {
          range: "1h",
          step: 60,
          times: [1764000000, 1764000060],
          series: {
            requests: [12, 9],
            errors: [0, 1],
            bytes_in: [820, 640],
            bytes_out: [15200, 11800],
            lat_avg: [42, 38],
            lat_p95: [120, 98],
            cpu: [3.2, 2.8],
            mem: [48000000, 48100000],
            mem_limit: [268435456, 268435456],
            cpu_limit: [50, 50],
          },
        },
      },
      {
        status: 400,
        description: "Unknown range",
        example: { error: "range must be 1h, 6h, 24h or 7d" },
      },
      R404,
      R401,
    ],
  },
  {
    id: "apps-codeberg-webhook",
    method: "get",
    path: "/apps/{id}/codeberg-webhook",
    tag: "Apps",
    summary: "Codeberg webhook details",
    description: needs(
      "user:apps",
      "For apps hosted on Codeberg: the address and secret to put in the repo's Settings, Webhooks, Forgejo, so pushes redeploy the app.",
    ),
    auth: "any",
    scope: "user:apps",
    parameters: [appIdParam],
    responses: [
      {
        status: 200,
        description: "What to enter in Codeberg",
        example: {
          url: "https://api.kilndb.com/hooks/codeberg/0123456789abcdef",
          secret: "k3Jx9…",
          branch: "main",
        },
      },
      R404,
      R401,
    ],
  },
  {
    id: "domains-list",
    method: "get",
    path: "/apps/{id}/domains",
    tag: "Apps",
    summary: "List custom domains",
    description: needs(
      "user:apps",
      "Each domain comes with the DNS records to add and where it stands. `enabled` is false when custom domains aren't switched on for this server.",
    ),
    auth: "any",
    scope: "user:apps",
    parameters: [appIdParam],
    responses: [
      {
        status: 200,
        description: "The domains",
        example: {
          enabled: true,
          target: "my-bot.kilndb.com",
          domains: [
            {
              id: "a1b2c3d4e5f6",
              domain: "app.example.com",
              status: "pending",
            },
          ],
        },
      },
      R404,
      R401,
    ],
  },
  {
    id: "domains-add",
    method: "post",
    path: "/apps/{id}/domains",
    tag: "Apps",
    summary: "Add a custom domain",
    description: needs(
      "user:apps",
      "Then add the TXT and CNAME records the response shows. Kiln checks them every few minutes and sets up a certificate when they're right.",
    ),
    auth: "any",
    scope: "user:apps",
    parameters: [appIdParam],
    body: {
      contentType: "application/json",
      examples: [{ name: "Subdomain", value: { domain: "app.example.com" } }],
    },
    responses: [
      {
        status: 201,
        description: "Added, waiting for DNS",
        example: {
          domain: {
            id: "a1b2c3d4e5f6",
            domain: "app.example.com",
            status: "pending",
          },
        },
      },
      {
        status: 400,
        description: "Not a usable domain, or already in use",
        example: { error: "That domain is already used by another app" },
      },
      R404,
      R401,
    ],
  },
  {
    id: "domains-check",
    method: "post",
    path: "/apps/{id}/domains/{domainId}/check",
    tag: "Apps",
    summary: "Check a domain now",
    description: needs(
      "user:apps",
      "Looks at your DNS and the certificate right away instead of waiting for the next check.",
    ),
    auth: "any",
    scope: "user:apps",
    parameters: [
      appIdParam,
      {
        name: "domainId",
        in: "path",
        description: "Domain id",
        example: "a1b2c3d4e5f6",
      },
    ],
    responses: [
      {
        status: 200,
        description: "The domains again",
        example: {
          domains: [
            {
              id: "a1b2c3d4e5f6",
              domain: "app.example.com",
              status: "pending",
            },
          ],
        },
      },
      R404,
      R401,
    ],
  },
  {
    id: "domains-delete",
    method: "delete",
    path: "/apps/{id}/domains/{domainId}",
    tag: "Apps",
    summary: "Remove a custom domain",
    description: needs("user:apps"),
    auth: "any",
    scope: "user:apps",
    noTry: true,
    parameters: [
      appIdParam,
      {
        name: "domainId",
        in: "path",
        description: "Domain id",
        example: "a1b2c3d4e5f6",
      },
    ],
    responses: [{ status: 204, description: "Removed" }, R404, R401],
  },
  {
    id: "github-status",
    method: "get",
    path: "/github",
    tag: "Repositories",
    summary: "GitHub connection",
    description: needs(
      "user:apps",
      "Whether the Kiln GitHub App is set up, whether you're connected, and which accounts or organizations you've installed it on. Open `installUrl` in a browser to add an account or change which repos Kiln can see.",
    ),
    auth: "any",
    scope: "user:apps",
    responses: [
      {
        status: 200,
        description: "The connection",
        example: {
          enabled: true,
          installUrl: "https://api.kilndb.com/github/install",
          connectUrl: "https://api.kilndb.com/github/connect",
          appUrl: "https://github.com/apps/kilnbot",
          connected: true,
          installations: [{ id: "123", account: "itsbr0dyy", type: "User" }],
        },
      },
      R401,
    ],
  },
  {
    id: "github-install",
    method: "get",
    path: "/github/install",
    tag: "Repositories",
    summary: "Install the GitHub App",
    description:
      "Redirects to GitHub to add the Kiln App to an account or organization, and to choose which repositories it can see. Open it in the browser.",
    auth: "session",
    noTry: true,
    responses: [{ status: 302, description: "Redirect to GitHub" }],
  },
  {
    id: "github-connect",
    method: "get",
    path: "/github/connect",
    tag: "Repositories",
    summary: "Refresh the GitHub connection",
    description:
      "For when the App is already installed and you only need to reconnect. Open it in the browser.",
    auth: "session",
    noTry: true,
    responses: [{ status: 302, description: "Redirect to GitHub" }],
  },
  {
    id: "github-repos",
    method: "get",
    path: "/github/repos",
    tag: "Repositories",
    summary: "List GitHub repos",
    description: needs(
      "user:apps",
      "The repos you can build from, in one installation. Only repos you and the Kiln App can both reach are listed. Use an `id` as `repoId` when creating an app.",
    ),
    auth: "any",
    scope: "user:apps",
    parameters: [
      {
        name: "installation",
        in: "query",
        description: "Installation id from GET /github",
        required: true,
        example: "123",
      },
      { name: "q", in: "query", description: "Filter by name", example: "bot" },
    ],
    responses: [
      { status: 200, description: "The repos", example: { repos: [repo] } },
      {
        status: 409,
        description: "Reconnect GitHub",
        example: { error: "Reconnect GitHub" },
      },
      R404,
      R401,
    ],
  },
  {
    id: "github-remove",
    method: "delete",
    path: "/github/installations/{id}",
    tag: "Repositories",
    summary: "Forget an installation",
    description: needs(
      "user:apps",
      "Removes it from your Kiln account. To remove the App from GitHub itself, do it in GitHub's settings.",
    ),
    auth: "any",
    scope: "user:apps",
    noTry: true,
    parameters: [
      {
        name: "id",
        in: "path",
        description: "Installation id",
        example: "123",
      },
    ],
    responses: [{ status: 204, description: "Removed" }, R404, R401],
  },
  {
    id: "codeberg-status",
    method: "get",
    path: "/codeberg",
    tag: "Repositories",
    summary: "Codeberg connection",
    description: needs(
      "user:apps",
      "Whether Codeberg login is set up, which Codeberg account is connected to yours, and whether Kiln can read your repos right now. Open `connectUrl` in a browser to give Kiln read access.",
    ),
    auth: "any",
    scope: "user:apps",
    responses: [
      {
        status: 200,
        description: "The connection",
        example: {
          enabled: true,
          connectUrl: "https://api.kilndb.com/auth/codeberg?repos=1",
          account: "itsbr0dyy",
          connected: true,
        },
      },
      R401,
    ],
  },
  {
    id: "codeberg-repos",
    method: "get",
    path: "/codeberg/repos",
    tag: "Repositories",
    summary: "List Codeberg repos",
    description: needs(
      "user:apps",
      "Repos you own or collaborate on, private ones included. Use an `id` as `repoId` when creating an app.",
    ),
    auth: "any",
    scope: "user:apps",
    parameters: [
      { name: "q", in: "query", description: "Filter by name", example: "bot" },
    ],
    responses: [
      {
        status: 200,
        description: "The repos",
        example: {
          repos: [
            { ...repo, id: 789, html_url: "https://codeberg.org/you/your-app" },
          ],
        },
      },
      {
        status: 409,
        description: "Connect or reconnect Codeberg",
        example: { error: "Reconnect Codeberg" },
      },
      R401,
    ],
  },
  {
    id: "codeberg-disconnect",
    method: "delete",
    path: "/codeberg",
    tag: "Repositories",
    summary: "Forget Codeberg repo access",
    description: needs(
      "user:apps",
      "Kiln forgets its read access to your Codeberg repos. Your Codeberg login stays connected. Existing apps from Codeberg need it again to redeploy private repos.",
    ),
    auth: "any",
    scope: "user:apps",
    noTry: true,
    responses: [{ status: 204, description: "Forgotten" }, R401],
  },

  {
    id: "images-types",
    method: "get",
    path: "/images/types",
    tag: "CDN",
    summary: "What you can upload",
    description: needs(
      "user:cdn",
      "The accepted kinds, file types and size limits.",
    ),
    auth: "any",
    scope: "user:cdn",
    responses: [
      {
        status: 200,
        description: "The list",
        example: {
          types: [
            {
              kind: "image",
              extensions: ["png", "jpg", "webp"],
              max_bytes: 10485760,
            },
          ],
        },
      },
      R401,
    ],
  },
  {
    id: "images-list",
    method: "get",
    path: "/images",
    tag: "CDN",
    summary: "List files",
    description: needs(
      "user:cdn",
      "Newest first. Variant names and URLs come from the image processor.",
    ),
    auth: "any",
    scope: "user:cdn",
    parameters: [
      {
        name: "limit",
        in: "query",
        description: "1-100, default 50",
        example: "24",
        type: "integer",
      },
      {
        name: "offset",
        in: "query",
        description: "How many to skip, default 0",
        example: "0",
        type: "integer",
      },
    ],
    responses: [
      {
        status: 200,
        description: "A page of files",
        example: { images: [image], hasMore: false },
      },
      scopeError("user:cdn"),
      R401,
    ],
  },
  {
    id: "images-upload",
    method: "post",
    path: "/images",
    tag: "CDN",
    summary: "Upload a file",
    description: needs(
      "user:cdn",
      "Multipart form with a `file` field. Images, video, audio, PDFs and text files, fonts and zip archives are allowed, and each kind has its own size limit. See GET /images/types for the full list. The upload counts toward your CDN storage.",
    ),
    auth: "any",
    scope: "user:cdn",
    body: {
      contentType: "multipart/form-data",
      description: "Form field: file",
      examples: [{ name: "Image", value: {} }],
    },
    responses: [
      {
        status: 201,
        description: "Uploaded and processed",
        example: { image },
      },
      {
        status: 400,
        description: "Missing or empty file",
        example: { error: "Missing 'file' field" },
      },
      {
        status: 413,
        description: "File too large, or your storage is full",
        example: { error: "File too large" },
      },
      {
        status: 502,
        description: "Image service unavailable",
        example: { error: "Image service unavailable" },
      },
      R429,
      R403,
      R401,
    ],
  },
  {
    id: "images-delete",
    method: "delete",
    path: "/images/{id}",
    tag: "CDN",
    summary: "Delete a file",
    description: needs("user:cdn", "Its links stop working."),
    auth: "any",
    scope: "user:cdn",
    noTry: true,
    parameters: [
      {
        name: "id",
        in: "path",
        description: "Image id (32 hex characters)",
        example: imageId,
      },
    ],
    responses: [{ status: 204, description: "Deleted" }, R404, R401],
  },
];

export function toOpenApi() {
  const paths: Record<string, Record<string, unknown>> = {};

  for (const op of operations) {
    paths[op.path] ??= {};
    paths[op.path]![op.method] = {
      operationId: op.id,
      summary: op.summary,
      description: op.description,
      tags: [op.tag],
      ...(op.scope ? { "x-kiln-scope": op.scope } : {}),
      security:
        op.auth === "none"
          ? []
          : op.auth === "session"
            ? [{ cookieAuth: [] }]
            : [
                { bearerAuth: [] },
                ...(op.dbKey ? [{ databaseKey: [] }] : []),
                { cookieAuth: [] },
              ],
      parameters: op.parameters?.map((p) => ({
        name: p.name,
        in: p.in,
        required: p.in === "path" ? true : !!p.required,
        description: p.description,
        schema: { type: p.type ?? "string" },
        example: p.example,
      })),
      requestBody: op.body
        ? {
            required: true,
            description: op.body.description,
            content:
              op.body.contentType === "application/json"
                ? {
                    "application/json": {
                      schema: { type: "object" },
                      examples: Object.fromEntries(
                        op.body.examples.map((e) => [
                          e.name,
                          { value: e.value },
                        ]),
                      ),
                    },
                  }
                : {
                    "multipart/form-data": {
                      schema: {
                        type: "object",
                        required: ["file"],
                        properties: {
                          file: { type: "string", format: "binary" },
                        },
                      },
                    },
                  },
          }
        : undefined,
      responses: Object.fromEntries(
        op.responses.map((r) => [
          String(r.status),
          {
            description: r.description,
            ...(r.example !== undefined
              ? { content: { "application/json": { example: r.example } } }
              : {}),
          },
        ]),
      ),
    };
  }

  return {
    openapi: "3.0.3",
    info: {
      title: "Kiln API",
      version: "1.1.0",
      description:
        "Databases, apps and CDN under one account. API keys have scopes (user:dbs, user:apps, user:cdn) that decide which parts they reach. Requests are rate limited per minute, see the X-RateLimit-* headers.",
    },
    servers: [{ url: API }],
    tags,
    paths,
    components: {
      securitySchemes: {
        cookieAuth: { type: "apiKey", in: "cookie", name: "session" },
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          description:
            "API key from the dashboard, starts with kiln_. It only reaches the areas its scopes allow.",
        },
        databaseKey: {
          type: "http",
          scheme: "bearer",
          description:
            "A key for one database, starts with kilndb_. Made for the query endpoint.",
        },
      },
    },
  };
}
