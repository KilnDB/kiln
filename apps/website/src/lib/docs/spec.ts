import { API } from "../auth.svelte";

export type Method = "get" | "post" | "patch" | "delete";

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

export type ApiResponse = { status: number; description: string; example?: unknown };

export type Operation = {
    id: string;
    method: Method;
    path: string;
    tag: string;
    summary: string;
    description?: string;
    auth: "none" | "session" | "any";
    parameters?: Param[];
    body?: Body;
    responses: ApiResponse[];
    noTry?: boolean;
};

export const tags = [
    { name: "Auth", description: "Log in with GitHub and check your session." },
    {
        name: "API key",
        description:
            "One key per account. These routes only accept your login session, so a key can never create or refresh keys.",
    },
    { name: "Databases", description: "Each database runs in its own container, owned by the account that created it." },
    { name: "CDN", description: "Upload images and get links to every size." },
    { name: "Health", description: "Is the API up?" },
];

const R401: ApiResponse = { status: 401, description: "Not logged in or invalid API key", example: { error: "Unauthorized" } };
const R403: ApiResponse = { status: 403, description: "Request came from a disallowed origin", example: { error: "Forbidden" } };
const R404: ApiResponse = { status: 404, description: "Not found, or it isn't yours", example: { error: "Not found" } };

const db = {
    id: "a1b2c3d4e5",
    name: "my-app-db",
    type: "postgres",
    status: "running",
    port: 24817,
    created_at: "2026-10-15T19:21:12.000Z",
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
};

const imageId = "9f2c4a1e7b3d4c58a0e6f1b2c3d4e5f6";

const image = {
    id: imageId,
    variants: {
        thumb: { url: "https://cdn.example.com/9f2c…/thumb.webp", width: 320, height: 180, bytes: 9120 },
        large: { url: "https://cdn.example.com/9f2c…/large.webp", width: 1920, height: 1080, bytes: 140233 },
    },
    created_at: "2026-10-15T19:21:12.000Z",
};

const idParam: Param = {
    name: "id",
    in: "path",
    description: "Database id",
    example: "a1b2c3d4e5",
};

export const operations: Operation[] = [
    {
        id: "health",
        method: "get",
        path: "/health",
        tag: "Health",
        summary: "Health check",
        auth: "none",
        responses: [{ status: 200, description: "The API is up", example: { ok: true } }],
    },

    {
        id: "auth-github",
        method: "get",
        path: "/auth/github",
        tag: "Auth",
        summary: "Start GitHub login",
        description:
            "Redirects to GitHub, then back to the site with a session cookie. Open it in the browser, it isn't meant to be called with fetch.",
        auth: "none",
        noTry: true,
        responses: [{ status: 302, description: "Redirect to GitHub" }],
    },
    {
        id: "auth-me",
        method: "get",
        path: "/auth/me",
        tag: "Auth",
        summary: "Current user",
        auth: "session",
        responses: [{ status: 200, description: "The logged-in user", example: { user } }, R401],
    },
    {
        id: "auth-logout",
        method: "post",
        path: "/auth/logout",
        tag: "Auth",
        summary: "Log out",
        description: "Deletes the session and clears the cookie.",
        auth: "session",
        responses: [{ status: 200, description: "Logged out", example: { ok: true } }],
    },

    {
        id: "apikey-get",
        method: "get",
        path: "/auth/api-key",
        tag: "API key",
        summary: "Get key info",
        description: "Never returns the full key. `apiKey` is null if you don't have one.",
        auth: "session",
        responses: [
            {
                status: 200,
                description: "Key info",
                example: { apiKey: { prefix: "kiln_AbCd12", created_at: "2026-10-15T19:21:12.000Z", last_used_at: null } },
            },
            R401,
        ],
    },
    {
        id: "apikey-create",
        method: "post",
        path: "/auth/api-key",
        tag: "API key",
        summary: "Create API key",
        description: "The full key is only returned here, once. Only a hash is stored.",
        auth: "session",
        responses: [
            {
                status: 201,
                description: "Key created",
                example: {
                    apiKey: { key: "kiln_x7Qm…", prefix: "kiln_x7Qm2p", created_at: "2026-10-15T19:21:12.000Z" },
                },
            },
            { status: 409, description: "You already have a key", example: { error: "You already have an API key, use /auth/api-key/refresh to replace it" } },
            R401,
        ],
    },
    {
        id: "apikey-refresh",
        method: "post",
        path: "/auth/api-key/refresh",
        tag: "API key",
        summary: "Refresh API key",
        description: "Replaces your key with a new one. The old key stops working immediately.",
        auth: "session",
        responses: [
            {
                status: 200,
                description: "New key",
                example: {
                    apiKey: { key: "kiln_k9Lw…", prefix: "kiln_k9Lw3z", created_at: "2026-10-15T19:21:12.000Z" },
                },
            },
            R401,
        ],
    },
    {
        id: "apikey-delete",
        method: "delete",
        path: "/auth/api-key",
        tag: "API key",
        summary: "Revoke API key",
        auth: "session",
        responses: [{ status: 204, description: "Revoked" }, R404, R401],
    },

    {
        id: "db-list",
        method: "get",
        path: "/db",
        tag: "Databases",
        summary: "List databases",
        auth: "any",
        responses: [{ status: 200, description: "Your databases (no secrets)", example: { databases: [db] } }, R401],
    },
    {
        id: "db-get",
        method: "get",
        path: "/db/{id}",
        tag: "Databases",
        summary: "Get a database",
        description: "Includes the username, password and connection string.",
        auth: "any",
        parameters: [idParam],
        responses: [{ status: 200, description: "The database", example: { database: dbWithSecrets } }, R404, R401],
    },
    {
        id: "db-create",
        method: "post",
        path: "/db/create",
        tag: "Databases",
        summary: "Create a database",
        description:
            "Starts a new container with a generated id. Types: postgres, redis, mongo, sqlite. SQLite runs libSQL and is only reachable from the server for now, use the query endpoint.",
        auth: "any",
        body: {
            contentType: "application/json",
            examples: [
                { name: "Postgres", value: { name: "my-app-db", type: "postgres" } },
                { name: "Redis", value: { name: "cache", type: "redis" } },
                { name: "Mongo", value: { name: "docs", type: "mongo" } },
                { name: "SQLite", value: { name: "notes", type: "sqlite" } },
            ],
        },
        responses: [
            { status: 201, description: "Created and running", example: { database: dbWithSecrets } },
            { status: 400, description: "Invalid name or type", example: { error: "type must be one of: redis, postgres, sqlite, mongo" } },
            { status: 409, description: "Name already used", example: { error: "You already have a database with that name" } },
            { status: 502, description: "The container failed to start", example: { error: "Failed to start database", detail: "…" } },
            R401,
        ],
    },
    {
        id: "db-edit",
        method: "patch",
        path: "/db/{id}/edit",
        tag: "Databases",
        summary: "Rename or change id",
        description: "Send `name`, `id`, or both. Ids are 3-32 characters: a-z, 0-9 and dashes.",
        auth: "any",
        parameters: [idParam],
        body: {
            contentType: "application/json",
            examples: [
                { name: "Rename", value: { name: "renamed-db" } },
                { name: "Change id", value: { id: "my-new-id" } },
            ],
        },
        responses: [
            { status: 200, description: "Updated database", example: { database: dbWithSecrets } },
            { status: 400, description: "Invalid name or id", example: { error: "Invalid name" } },
            { status: 409, description: "Name or id already taken", example: { error: "That id is already taken" } },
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
        description: "Removes the container and its data permanently.",
        auth: "any",
        parameters: [idParam],
        responses: [
            { status: 204, description: "Deleted" },
            { status: 502, description: "Container removal failed", example: { error: "Container removal failed", detail: "…" } },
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
        auth: "any",
        parameters: [idParam],
        responses: [{ status: 200, description: "Restarted", example: { id: "a1b2c3d4e5", status: "running" } }, R404, R401],
    },
    {
        id: "db-pause",
        method: "post",
        path: "/db/{id}/pause",
        tag: "Databases",
        summary: "Pause",
        description: "Stops the container. Data is kept.",
        auth: "any",
        parameters: [idParam],
        responses: [{ status: 200, description: "Paused", example: { id: "a1b2c3d4e5", status: "paused" } }, R404, R401],
    },
    {
        id: "db-start",
        method: "post",
        path: "/db/{id}/start",
        tag: "Databases",
        summary: "Start",
        auth: "any",
        parameters: [idParam],
        responses: [{ status: 200, description: "Started", example: { id: "a1b2c3d4e5", status: "running" } }, R404, R401],
    },
    {
        id: "db-query",
        method: "post",
        path: "/db/{id}/query",
        tag: "Databases",
        summary: "Run a query",
        description:
            "Talks to the database for you. The body depends on the type. SQL types take `sql` and optional `params`. Redis takes one `command` array (SHUTDOWN, CONFIG, DEBUG, MODULE, REPLICAOF, SLAVEOF, MONITOR, SUBSCRIBE, PSUBSCRIBE, SAVE and BGSAVE are blocked). Mongo takes `collection` and `op` (find, insertOne, insertMany, updateOne, updateMany, deleteOne, deleteMany, countDocuments, aggregate) plus `filter`, `document`, `documents`, `update`, `pipeline`, `sort` or `limit`. Queries time out after 15s and return at most 1000 rows. The database must be running.",
        auth: "any",
        parameters: [idParam],
        body: {
            contentType: "application/json",
            examples: [
                { name: "Postgres", value: { sql: "SELECT * FROM users WHERE id = $1", params: [1] } },
                { name: "SQLite", value: { sql: "INSERT INTO notes (body) VALUES (?)", params: ["hello"] } },
                { name: "Redis", value: { command: ["SET", "greeting", "hello"] } },
                { name: "Mongo", value: { collection: "users", op: "find", filter: { age: { $gt: 18 } }, limit: 50 } },
            ],
        },
        responses: [
            {
                status: 200,
                description: "Result (shape depends on the type, this is Postgres)",
                example: { rows: [{ id: 1, name: "Brody" }], count: 1, truncated: false },
            },
            { status: 400, description: "Bad request or the query failed", example: { error: "Query failed", detail: "relation \"users\" does not exist" } },
            { status: 409, description: "Database isn't running", example: { error: "Database is paused" } },
            R404,
            R401,
        ],
    },

    {
        id: "images-list",
        method: "get",
        path: "/images",
        tag: "CDN",
        summary: "List images",
        description: "Newest first. Variant names and URLs come from the image processor.",
        auth: "any",
        parameters: [
            { name: "limit", in: "query", description: "1-100, default 50", example: "24", type: "integer" },
            { name: "offset", in: "query", description: "How many to skip, default 0", example: "0", type: "integer" },
        ],
        responses: [{ status: 200, description: "A page of images", example: { images: [image], hasMore: false } }, R401],
    },
    {
        id: "images-upload",
        method: "post",
        path: "/images",
        tag: "CDN",
        summary: "Upload a file",
        description:
            "Multipart form with a `file` field. Images, video, audio, PDFs and text files, fonts and zip archives are allowed, and each kind has its own size limit. See GET /images/types for the full list.",
        auth: "any",
        body: {
            contentType: "multipart/form-data",
            description: "Form field: file",
            examples: [{ name: "Image", value: {} }],
        },
        responses: [
            { status: 201, description: "Uploaded and processed", example: { image } },
            { status: 400, description: "Missing or empty file", example: { error: "Missing 'file' field" } },
            { status: 413, description: "File too large", example: { error: "File too large" } },
            { status: 502, description: "Image service unavailable", example: { error: "Image service unavailable" } },
            R403,
            R401,
        ],
    },
    {
        id: "images-delete",
        method: "delete",
        path: "/images/{id}",
        tag: "CDN",
        summary: "Delete an image",
        description: "Its links stop working.",
        auth: "any",
        parameters: [{ name: "id", in: "path", description: "Image id (32 hex characters)", example: imageId }],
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
            security:
                op.auth === "none"
                    ? []
                    : op.auth === "session"
                      ? [{ cookieAuth: [] }]
                      : [{ bearerAuth: [] }, { cookieAuth: [] }],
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
                                            op.body.examples.map((e) => [e.name, { value: e.value }]),
                                        ),
                                    },
                                }
                              : {
                                    "multipart/form-data": {
                                        schema: {
                                            type: "object",
                                            required: ["file"],
                                            properties: { file: { type: "string", format: "binary" } },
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
            version: "1.0.0",
            description: "Databases and CDN under one account.",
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
                    description: "API key from the dashboard, starts with kiln_",
                },
            },
        },
    };
}