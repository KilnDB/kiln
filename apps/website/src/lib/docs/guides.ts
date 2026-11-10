export type Block =
    | { type: "p"; text: string }
    | { type: "list"; items: string[] }
    | { type: "code"; code: string; title?: string }
    | { type: "note"; text: string; tone?: "info" | "warn" }
    | { type: "table"; head: string[]; rows: string[][] };

export type Section = { id: string; title: string; blocks: Block[] };
export type Guide = { slug: string; title: string; summary: string; sections: Section[] };

export const guides: Guide[] = [
    {
        slug: "getting-started",
        title: "Getting started",
        summary: "Log in, find your way around the dashboard, and make your first API call.",
        sections: [
            {
                id: "what-is-kiln",
                title: "What Kiln gives you",
                blocks: [
                    { type: "p", text: "Kiln hosts three things under one account, so you don't have to juggle providers:" },
                    {
                        type: "list",
                        items: [
                            "**Databases**: PostgreSQL, Redis, MongoDB and SQLite, each in its own container. [Read the guide](/docs/guides/databases)",
                            "**CDN**: fast links for images and other files. [Read the guide](/docs/guides/cdn)",
                            "**Apps**: run a container straight from a GitHub repo. [Read the guide](/docs/guides/apps)",
                        ],
                    },
                ],
            },
            {
                id: "account",
                title: "Your account",
                blocks: [
                    {
                        type: "p",
                        text: "Log in with GitHub from the home page, there is no separate password. Your dashboard is at [/dashboard](/dashboard).",
                    },
                    {
                        type: "p",
                        text: "Everything you create belongs to your account. You can share a database with other people, see [sharing](/docs/guides/databases#sharing).",
                    },
                ],
            },
            {
                id: "api-keys",
                title: "API keys",
                blocks: [
                    {
                        type: "p",
                        text: "Anything you can do in the dashboard you can do from a script. Open **API key** in the dashboard and create a key. You get one key per account, it starts with `kiln_`, and it's shown only once, so copy it right away.",
                    },
                    {
                        type: "code",
                        title: "Your first request",
                        code: `curl https://api.kilndb.com/db \\
  -H "Authorization: Bearer kiln_YOUR_KEY"`,
                    },
                    {
                        type: "note",
                        text: "A key has full access to your databases, CDN files and apps, so treat it like a password. **Refresh** replaces the key and the old one stops working immediately. A key can't create or refresh keys, that always needs a login.",
                        tone: "warn",
                    },
                ],
            },
            {
                id: "next",
                title: "Where to next",
                blocks: [
                    {
                        type: "list",
                        items: [
                            "Create your first [database](/docs/guides/databases)",
                            "Upload files to the [CDN](/docs/guides/cdn)",
                            "Deploy an [app](/docs/guides/apps) from GitHub",
                            "Browse every endpoint in the [API reference](/docs/api)",
                        ],
                    },
                ],
            },
        ],
    },

    {
        slug: "databases",
        title: "Databases",
        summary: "Create PostgreSQL, Redis, MongoDB or SQLite databases, connect to them, query them, and share them.",
        sections: [
            {
                id: "overview",
                title: "Overview",
                blocks: [
                    {
                        type: "p",
                        text: "Each database runs in its own container with its own storage, owned by the account that created it.",
                    },
                    {
                        type: "table",
                        head: ["Type", "Good for", "Notes"],
                        rows: [
                            ["PostgreSQL", "Relational data", "Database `kiln`, user `kiln`"],
                            ["Redis", "Caching, queues, counters", "Password protected"],
                            ["MongoDB", "Documents", "User `kiln`"],
                            ["SQLite", "Small apps, simple storage", "Runs libSQL over HTTP, only reachable from Kiln itself for now"],
                        ],
                    },
                ],
            },
            {
                id: "create",
                title: "Create a database",
                blocks: [
                    {
                        type: "p",
                        text: "In the dashboard open **Databases**, pick a name and a type, and click **Create**. It takes a few seconds. Every database gets a random id like `a1b2c3d4e5`, and you can change the id and name later from its settings.",
                    },
                    {
                        type: "code",
                        title: "Or with the API",
                        code: `curl -X POST https://api.kilndb.com/db/create \\
  -H "Authorization: Bearer kiln_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"name":"my-app-db","type":"postgres"}'`,
                    },
                ],
            },
            {
                id: "connect",
                title: "Connect to it",
                blocks: [
                    {
                        type: "p",
                        text: "Open the database page. The **Connection** panel has the username, password, port and a ready-made connection string.",
                    },
                    {
                        type: "code",
                        code: `# PostgreSQL
postgres://kiln:PASSWORD@HOST:PORT/kiln

# Redis
redis://:PASSWORD@HOST:PORT

# MongoDB
mongodb://kiln:PASSWORD@HOST:PORT`,
                    },
                    { type: "note", text: "For MongoDB, add `?authSource=admin` to the connection string if your driver asks for it." },
                    {
                        type: "note",
                        text: "The password is visible on the database page, and to anyone you share the database with.",
                        tone: "warn",
                    },
                ],
            },
            {
                id: "studio",
                title: "Studio and the console",
                blocks: [
                    {
                        type: "p",
                        text: "PostgreSQL and SQLite databases have **Studio**, a VS Code style workspace. Open a database and click **Studio**.",
                    },
                    {
                        type: "list",
                        items: [
                            "**SQL editor** with autocomplete for your own tables and columns. Press Ctrl/⌘+Enter to run it, or only the selected text if you've selected some.",
                            "**Table editor**: double-click a cell to edit it, insert and delete rows, filter with a `WHERE` clause. Tables need a primary key to be editable.",
                            "Results show up to 1000 rows and can be downloaded as CSV.",
                        ],
                    },
                    {
                        type: "p",
                        text: "Redis and MongoDB use the **Console** on the database page: a single command for Redis, or a small JSON body for MongoDB.",
                    },
                ],
            },
            {
                id: "query-api",
                title: "Query from the API",
                blocks: [
                    { type: "p", text: "`POST /db/<id>/query` runs a query for you. The body depends on the database type." },
                    {
                        type: "table",
                        head: ["Type", "Request body"],
                        rows: [
                            ['PostgreSQL, SQLite', '`{"sql": "SELECT 1", "params": []}`'],
                            ["Redis", '`{"command": ["SET", "key", "value"]}`'],
                            ["MongoDB", '`{"collection": "users", "op": "find", "filter": {}}`'],
                        ],
                    },
                    {
                        type: "code",
                        code: `curl -X POST https://api.kilndb.com/db/YOUR_DB_ID/query \\
  -H "Authorization: Bearer kiln_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"sql":"SELECT now()"}'`,
                    },
                    {
                        type: "note",
                        text: "Queries stop after 15 seconds and return at most 1000 rows. The database has to be running. See the [API reference](/docs/api#db-query) for every option.",
                    },
                ],
            },
            {
                id: "manage",
                title: "Start, pause and delete",
                blocks: [
                    {
                        type: "list",
                        items: [
                            "**Pause** stops the container but keeps your data. **Start** brings it back and **Restart** restarts it.",
                            "**Rename** or change the **id** from the database's settings.",
                            "**Delete** removes the container and its data permanently.",
                        ],
                    },
                ],
            },
            {
                id: "sharing",
                title: "Sharing a database",
                blocks: [
                    {
                        type: "p",
                        text: "Open a database, scroll to **Sharing** and click **Create invite link**. Send the link to the person. It works once and expires after 7 days. They log in with GitHub, accept, and the database appears in their list.",
                    },
                    {
                        type: "table",
                        head: ["Role", "What they can do"],
                        rows: [
                            ["Member", "Use the database: see its credentials, start, pause, restart and query it. They can leave at any time."],
                            ["Manager", "Everything a member can, plus rename it, change its id and invite other people."],
                            ["Owner", "Everything, plus delete it, remove people, and promote a member to manager."],
                        ],
                    },
                    {
                        type: "note",
                        text: "Promotion happens once: the owner can promote a member to manager, but there is no demotion. To undo it, remove the person and invite them again.",
                    },
                    {
                        type: "note",
                        text: "Removing someone cuts their access in Kiln, but they've already seen the database password. To lock a database down fully, create a new one and move your data.",
                        tone: "warn",
                    },
                    { type: "p", text: "A database can be shared with up to 10 people, counting invites that haven't been used yet." },
                ],
            },
            {
                id: "notifications",
                title: "Discord notifications",
                blocks: [
                    {
                        type: "p",
                        text: "Owners can send a database's activity to their own Discord channel. In Discord go to **Server Settings → Integrations → Webhooks → New Webhook**, pick a channel and copy the URL. Paste it into **Discord webhook** on the database page. Kiln sends a test message to confirm it works.",
                    },
                    {
                        type: "list",
                        items: [
                            "Started, paused, restarted, renamed, id changed and deleted",
                            "Invite created, someone joined, someone was promoted, removed or left",
                        ],
                    },
                    {
                        type: "note",
                        text: "Passwords, connection strings and invite links are never sent. The webhook URL is stored privately and only shown masked. If you delete the webhook in Discord, Kiln stops using it.",
                    },
                ],
            },
        ],
    },

    {
        slug: "cdn",
        title: "CDN",
        summary: "Upload images, video, audio, documents and more, and get fast links to them.",
        sections: [
            {
                id: "upload",
                title: "Upload files",
                blocks: [
                    {
                        type: "p",
                        text: "Open **CDN** in the dashboard and drop files onto the page, or click to choose them. You can upload several at once.",
                    },
                    {
                        type: "code",
                        title: "Or with the API",
                        code: `curl -X POST https://api.kilndb.com/images \\
  -H "Authorization: Bearer kiln_YOUR_KEY" \\
  -F "file=@./photo.png"`,
                    },
                ],
            },
            {
                id: "types",
                title: "What you can upload",
                blocks: [
                    {
                        type: "table",
                        head: ["Kind", "Types", "Max size"],
                        rows: [
                            ["Images", "png, jpg, jpeg, gif, webp, avif, svg", "10 MB"],
                            ["Video", "mp4, webm, mov", "100 MB"],
                            ["Audio", "mp3, wav, ogg, m4a, flac", "50 MB"],
                            ["Documents", "pdf, txt, csv, json, md", "25 MB"],
                            ["Fonts", "woff, woff2, ttf, otf", "5 MB"],
                            ["Archives", "zip", "100 MB"],
                        ],
                    },
                    {
                        type: "note",
                        text: "Kiln checks the file's contents, not just its name, so a renamed file is refused. `GET /images/types` returns this list.",
                    },
                ],
            },
            {
                id: "links",
                title: "Your links",
                blocks: [
                    {
                        type: "p",
                        text: "Images are converted to WebP in three sizes: `thumb` (200 px wide), `medium` (800) and `large` (1600). Each size has its own link. Other files are stored exactly as uploaded and have one link, called `original`.",
                    },
                    {
                        type: "code",
                        code: `https://cdn.kilndb.com/images/<id>/large.webp
https://cdn.kilndb.com/files/<id>/report.pdf`,
                    },
                    { type: "p", text: "On the CDN page, click a size under any file to copy its link." },
                ],
            },
            {
                id: "serving",
                title: "How files are served",
                blocks: [
                    {
                        type: "list",
                        items: [
                            "Files are cached for a year and can be used from any website.",
                            "Video and audio can be seeked, so players work normally.",
                            "Non-image files are served with the right content type in a sandbox, so they can't run scripts.",
                        ],
                    },
                ],
            },
            {
                id: "delete",
                title: "Deleting files",
                blocks: [
                    {
                        type: "p",
                        text: "Delete a file from the CDN page, or with `DELETE /images/<id>`. Its links stop working immediately.",
                    },
                ],
            },
        ],
    },

    {
        slug: "apps",
        title: "Apps",
        summary: "Run a container from a GitHub repo. Add a kiln.yml or kiln.toml and Kiln builds and hosts it.",
        sections: [
            {
                id: "overview",
                title: "How it works",
                blocks: [
                    { type: "p", text: "Link a GitHub repo and Kiln does the rest:" },
                    {
                        type: "list",
                        items: [
                            "Clones your repo",
                            "Reads your config file (`kiln.yml` or `kiln.toml`)",
                            "Builds your Dockerfile, or pulls the image you named",
                            "Starts the container and gives it a web address",
                        ],
                    },
                    { type: "p", text: "You watch the build and the app's output live in the dashboard." },
                ],
            },
            {
                id: "requirements",
                title: "What your repo needs",
                blocks: [
                    {
                        type: "list",
                        items: [
                            "A **public** GitHub repo (private repos aren't supported yet)",
                            "A `Dockerfile`, or a ready-made image named in your config",
                            "A config file at the **root** of the repo: `kiln.yml` or `kiln.toml`, not both",
                            "A web server inside that listens on the port you configure",
                        ],
                    },
                ],
            },
            {
                id: "create",
                title: "Create an app",
                blocks: [
                    {
                        type: "p",
                        text: "Open **Apps**, enter a name and your repo URL (and a branch if it isn't the default), and click **Create and deploy**.",
                    },
                    {
                        type: "code",
                        title: "Or with the API",
                        code: `curl -X POST https://api.kilndb.com/apps \\
  -H "Authorization: Bearer kiln_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"name":"my-bot","repo":"https://github.com/you/your-app"}'`,
                    },
                ],
            },
            {
                id: "config",
                title: "The config file",
                blocks: [
                    { type: "p", text: "Use whichever format you prefer. They mean the same thing." },
                    {
                        type: "code",
                        title: "kiln.yml",
                        code: `run:
  port: 3000
  env:
    NODE_ENV: production

resources:
  memory: 512m
  cpu: 0.5`,
                    },
                    {
                        type: "code",
                        title: "kiln.toml",
                        code: `[kiln]
port = 3000
memory = "512m"
cpu = 0.5

[kiln.env]
NODE_ENV = "production"`,
                    },
                    {
                        type: "table",
                        head: ["Setting", "kiln.yml", "kiln.toml", "Default"],
                        rows: [
                            ["Port your app listens on", "`run.port`", "`kiln.port`", "required"],
                            ["Start command", "`run.command`", "`kiln.command`", "the image's own"],
                            ["Environment variables", "`run.env`", "`[kiln.env]`", "none"],
                            ["Memory", "`resources.memory`", "`kiln.memory`", "256m"],
                            ["CPU", "`resources.cpu`", "`kiln.cpu`", "0.5"],
                            ["Dockerfile path", "`build.dockerfile`", "`kiln.dockerfile`", "Dockerfile"],
                            ["Build folder", "`build.context`", "`kiln.context`", "."],
                            ["Ready-made image", "`build.image`", "`kiln.image`", "none"],
                        ],
                    },
                    {
                        type: "note",
                        text: "In TOML, `[kiln.env]` has to come last, after the plain `kiln` settings. Use either `image` or `dockerfile`/`context`, not both. Unknown settings are rejected with a message naming them, so typos don't silently do nothing.",
                    },
                    {
                        type: "note",
                        text: "Each app can use up to 1 GB of memory and 1 CPU. If you ask for more, it's lowered to that.",
                    },
                ],
            },
            {
                id: "ports",
                title: "Ports",
                blocks: [
                    {
                        type: "p",
                        text: "`port` is the port your app uses **inside its container**. Every app has its own network, so many apps can all use port 5000 without clashing. Kiln connects it to the web address for you.",
                    },
                    {
                        type: "list",
                        items: [
                            "Listen on all interfaces (`0.0.0.0`), not just `127.0.0.1`, or Kiln can't reach your app.",
                            "Kiln sets a `PORT` variable to your configured port, so `process.env.PORT` works.",
                        ],
                    },
                ],
            },
            {
                id: "env",
                title: "Environment variables and secrets",
                blocks: [
                    {
                        type: "p",
                        text: "There are two places for variables. Your config file is for non-secret settings, since it's in your repo. Anything secret, like tokens, goes in the app page's **Environment** panel: values are encrypted and never shown again.",
                    },
                    {
                        type: "list",
                        items: [
                            "If a name is in both places, the dashboard value wins.",
                            "Changes apply on the next deploy, so **Redeploy** after editing them.",
                            "Up to 50 variables, each up to 4096 characters. `PORT` and names starting with `KILN_` are reserved.",
                            "Kiln also sets `KILN_APP_URL` to your app's public address.",
                        ],
                    },
                ],
            },
            {
                id: "deploys",
                title: "Deploys and logs",
                blocks: [
                    {
                        type: "list",
                        items: [
                            "**Redeploy** pulls the latest code from your branch and rebuilds it.",
                            "Builds can take up to 10 minutes and the repo can be up to 200 MB.",
                            "The **Build log** shows the clone and build. The **Runtime log** shows your app's own output.",
                            "A redeploy replaces the running container once the new build succeeds, so expect a few seconds of downtime.",
                            "**Stop**, **Start** and **Restart** control the running container. **Delete** removes the app, its image and its logs.",
                        ],
                    },
                ],
            },
            {
                id: "runtime",
                title: "What your app runs in",
                blocks: [
                    {
                        type: "list",
                        items: [
                            "The filesystem is **read-only**, except `/tmp` (128 MB, kept in memory). Apps that write files to their own folder won't work yet, persistent storage is planned.",
                            "No extra Linux privileges, and at most 256 processes.",
                            "Each app is on its own network and can't reach other apps.",
                            "HTTP and WebSockets are supported.",
                            "If your app crashes, it's restarted automatically, until you stop it.",
                        ],
                    },
                ],
            },
            {
                id: "address",
                title: "Your app's address",
                blocks: [
                    {
                        type: "p",
                        text: "Your app is served at `https://<name>.<apps domain>`, shown at the top of the app page. The name comes from your app's name, lowercased. If it's taken, Kiln adds a short suffix.",
                    },
                ],
            },
            {
                id: "not-yet",
                title: "Not supported yet",
                blocks: [
                    {
                        type: "list",
                        items: [
                            "Private GitHub repos",
                            "Uploading a folder instead of linking a repo",
                            "Persistent storage and raw TCP ports",
                            "Deploying automatically on every push",
                            "`kiln.nix`",
                        ],
                    },
                ],
            },
            {
                id: "troubleshooting",
                title: "Troubleshooting",
                blocks: [
                    {
                        type: "table",
                        head: ["Message", "What it means", "Fix"],
                        rows: [
                            [
                                "No kiln.yml or kiln.toml found",
                                "The config file is missing or in a subfolder",
                                "Put it at the root of the repo",
                            ],
                            [
                                "Found kiln.yml and kiln.toml",
                                "Both files exist, Kiln won't guess",
                                "Delete one of them",
                            ],
                            [
                                "Couldn't clone the repo",
                                "The repo is private, or the URL or branch is wrong",
                                "Make it public and check the branch name",
                            ],
                            [
                                "The build failed",
                                "A Dockerfile step failed",
                                "Read the build log, and try `docker build .` locally",
                            ],
                            [
                                "The app stopped right after starting",
                                "Your process exited",
                                "Check the runtime log for a missing variable or a file write",
                            ],
                            [
                                "This app isn't responding (page)",
                                "Nothing is listening on your configured port",
                                "Bind to `0.0.0.0` and match `port` in your config",
                            ],
                            ["Unknown key ...", "A setting name is misspelled", "Compare with the table above"],
                        ],
                    },
                ],
            },
            {
                id: "example",
                title: "A complete example",
                blocks: [
                    { type: "p", text: "A tiny app that answers every request with `ok`. Three files in a repo are enough." },
                    {
                        type: "code",
                        title: "index.ts",
                        code: `Bun.serve({
    hostname: "0.0.0.0",
    port: Number(process.env.PORT ?? 5000),
    fetch: () => Response.json({ message: "ok" }),
});`,
                    },
                    {
                        type: "code",
                        title: "Dockerfile",
                        code: `FROM oven/bun:1-alpine
WORKDIR /app
COPY index.ts .
EXPOSE 5000
CMD ["bun", "index.ts"]`,
                    },
                    {
                        type: "code",
                        title: "kiln.toml",
                        code: `[kiln]
port = 5000
memory = "128m"
cpu = 0.25`,
                    },
                ],
            },
        ],
    },

    {
        slug: "limits",
        title: "Limits",
        summary: "Every size, time and count limit in one place.",
        sections: [
            {
                id: "all",
                title: "All limits",
                blocks: [
                    {
                        type: "table",
                        head: ["Area", "Limit"],
                        rows: [
                            ["Databases", "256 MB of memory and 0.5 CPU each"],
                            ["Database queries", "15 seconds and 1000 rows"],
                            ["Sharing", "10 people per database, invites work once and expire after 7 days"],
                            ["CDN uploads", "Images 10 MB, video 100 MB, audio 50 MB, documents 25 MB, fonts 5 MB, archives 100 MB"],
                            ["Apps per account", "3"],
                            ["App resources", "Up to 1 GB of memory and 1 CPU each"],
                            ["App builds", "10 minutes, repo up to 200 MB"],
                            ["App variables", "50, each up to 4096 characters"],
                            ["App disk", "`/tmp` only, 128 MB"],
                        ],
                    },
                    { type: "note", text: "These limits may change as Kiln grows. This page is kept up to date." },
                ],
            },
        ],
    },
];