export type Block =
  | { type: "p"; text: string }
  | { type: "list"; items: string[] }
  | { type: "code"; code: string; title?: string }
  | { type: "note"; text: string; tone?: "info" | "warn" }
  | { type: "table"; head: string[]; rows: string[][] };

export type Section = { id: string; title: string; blocks: Block[] };
export type Guide = {
  slug: string;
  title: string;
  summary: string;
  sections: Section[];
};

export const guides: Guide[] = [
  {
    slug: "getting-started",
    title: "Getting started",
    summary:
      "Log in, find your way around the dashboard, and make your first API call.",
    sections: [
      {
        id: "what-is-kiln",
        title: "What Kiln gives you",
        blocks: [
          {
            type: "p",
            text: "Kiln hosts three things under one account, so you don't have to juggle providers:",
          },
          {
            type: "list",
            items: [
              "**Databases**: PostgreSQL, MySQL, MongoDB, Redis, ClickHouse and SQLite, each in its own container. [Read the guide](/docs/guides/databases)",
              "**CDN**: fast links for images and other files. [Read the guide](/docs/guides/cdn)",
              "**Apps**: run a container straight from a GitHub or Codeberg repo. [Read the guide](/docs/guides/apps)",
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
            text: "Click **Log in** and choose GitHub or Codeberg, there is no separate password. The first time, Kiln makes your account and asks you to accept the Terms. Your dashboard is at [/dashboard](/dashboard).",
          },
          {
            type: "p",
            text: "Everything you create belongs to your account. You can share a database with other people, see [sharing](/docs/guides/databases#sharing). More about logins, settings and plans is in [Your account](/docs/guides/account).",
          },
        ],
      },
      {
        id: "api-keys",
        title: "API keys",
        blocks: [
          {
            type: "p",
            text: "Anything you can do in the dashboard you can do from a script. Open **API keys** in the dashboard, give a key a name, choose what it can reach, and create it. The key starts with `kiln_` and it's shown only once, so copy it right away.",
          },
          {
            type: "code",
            title: "Your first request",
            code: `curl https://api.kilndb.com/db \\
  -H "Authorization: Bearer kiln_YOUR_KEY"`,
          },
          {
            type: "note",
            text: "A key only reaches the areas you gave it: `user:dbs` for databases, `user:apps` for apps and `user:cdn` for the CDN. Treat keys like passwords, and make a separate one for each tool. Details are in [API keys](/docs/guides/api-keys).",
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
              "Deploy an [app](/docs/guides/apps) from GitHub or Codeberg",
              "Set up your [account and logins](/docs/guides/account)",
              "Browse every endpoint in the [API reference](/docs/api)",
            ],
          },
        ],
      },
    ],
  },

  {
    slug: "account",
    title: "Your account",
    summary:
      "Logins, settings, notifications, plans, and signing out of every device.",
    sections: [
      {
        id: "login",
        title: "Logging in",
        blocks: [
          {
            type: "p",
            text: "Kiln has no passwords. Click **Log in** and choose **GitHub** or **Codeberg**. The first time you log in with a service, Kiln makes your account from your profile there (username, picture and email), asks you to accept the [Terms](/legal/terms), and sends a welcome email if the service gave us an address.",
          },
          {
            type: "note",
            text: "GitHub and Codeberg are different logins. If you log in with Codeberg after using GitHub, you get a second, empty account unless you connected them first, see below.",
            tone: "warn",
          },
        ],
      },
      {
        id: "connections",
        title: "Connecting more than one login",
        blocks: [
          {
            type: "p",
            text: "Open **Settings -> Account -> Connections**. Press **Connect** next to a service to add it to the account you're logged in to. After that, either login opens the same account, with the same databases, apps and files.",
          },
          {
            type: "list",
            items: [
              "An account keeps one login per service.",
              "You can disconnect a login as long as another one is left, so you can't lock yourself out.",
              "Your name, picture and email follow the login you signed up with.",
              "Connecting GitHub is also what lets you use your private GitHub repos for apps.",
            ],
          },
          {
            type: "note",
            text: "If a login you try to connect already has its own Kiln account, Kiln can't connect it by itself. Ask an administrator to merge the two accounts on our [Discord](/discord). Everything on the other account moves to the one you keep.",
          },
        ],
      },
      {
        id: "settings",
        title: "Settings",
        blocks: [
          {
            type: "list",
            items: [
              "**Account** shows your details, which come from GitHub or Codeberg (change them there and log in again), your connections, and **Sign out everywhere**.",
              "**Appearance** switches between dark, light and system. It's remembered in your browser.",
            ],
          },
          {
            type: "p",
            text: "Open settings from your name at the top right, or from the dashboard sidebar.",
          },
        ],
      },
      {
        id: "sign-out-everywhere",
        title: "Sign out everywhere",
        blocks: [
          {
            type: "p",
            text: "If you lost a device or think someone has your login, press **Sign out everywhere** in **Settings -> Account**. Every login session ends, including the one you're using, and Kiln forgets your GitHub connection token, so you log in again.",
          },
          {
            type: "note",
            text: "This doesn't change your API keys or database passwords. Revoke keys on the API keys page if they might have leaked too.",
          },
        ],
      },
      {
        id: "activity",
        title: "Activity and notifications",
        blocks: [
          {
            type: "p",
            text: "The bell at the top shows what's new: logins, deploys that finished, databases created or shared, API key changes and more. The **Activity** page in the dashboard keeps the full history for 12 months, which you can filter by date and kind.",
          },
          {
            type: "p",
            text: "The activity log is private to you. Only you can see it, when you're logged in.",
          },
        ],
      },
      {
        id: "plans",
        title: "Plans and beta",
        blocks: [
          {
            type: "p",
            text: "How many databases and apps you can have, and how much CDN storage, depends on your plan. New accounts start on the standard plan. Beta testers get more, and a beta invite is a one-time link made for one email address: open it, log in, and the beta plan is yours.",
          },
          {
            type: "p",
            text: "Your numbers are on the dashboard Overview. See [Limits](/docs/guides/limits) for everything.",
          },
        ],
      },
      {
        id: "referrals",
        title: "Referrals",
        blocks: [
          {
            type: "p",
            text: "Share your referral link, `https://kilndb.com/r/<your id>`, which is on the **Referrals** page in the dashboard. When someone opens it and then creates a new Kiln account, they show up in your list and you get a notification.",
          },
          {
            type: "list",
            items: [
              "Only brand-new accounts count, and each account is credited to one person: the link it came through.",
              "The page shows how many people opened your link, how many signed up, and who. You can see their username and when they joined, nothing else.",
              "A link opened in one browser is remembered there for 30 days. If you're already logged in when you open someone's link, nothing is tracked.",
            ],
          },
        ],
      },
      {
        id: "delete",
        title: "Closing your account",
        blocks: [
          {
            type: "p",
            text: "Delete your databases, apps and files from the dashboard, then ask us to close the account on our [Discord](/discord) or by email. When an account is closed, its data is deleted for good, see the [Terms](/legal/terms#backups).",
          },
        ],
      },
    ],
  },

  {
    slug: "api-keys",
    title: "API keys",
    summary:
      "Make keys for scripts and tools, choose what each one can reach, and use database keys for one database.",
    sections: [
      {
        id: "overview",
        title: "How keys work",
        blocks: [
          {
            type: "p",
            text: "Open **API keys** in the dashboard to make one. Each key has a name, and a set of **scopes** that say which parts of Kiln it can reach. You can have up to 10 keys, and each is shown once when you make it, so copy it right away. Only a fingerprint is kept, so a lost key can't be recovered, just replaced.",
          },
          {
            type: "code",
            title: "Using a key",
            code: `curl https://api.kilndb.com/apps \\
  -H "Authorization: Bearer kiln_YOUR_KEY"`,
          },
        ],
      },
      {
        id: "scopes",
        title: "Scopes",
        blocks: [
          {
            type: "table",
            head: ["Scope", "What the key can reach"],
            rows: [
              [
                "`user:dbs`",
                "Databases: creating, managing, sharing and querying them (`/db…`), invites, and moving a database from Railway",
              ],
              [
                "`user:apps`",
                "Apps (`/apps…`), their settings and domains, and the GitHub and Codeberg repo lists",
              ],
              [
                "`user:cdn`",
                "CDN files: uploading, listing and deleting (`/images…`)",
              ],
            ],
          },
          {
            type: "p",
            text: "A few things need no scope, like `GET /usage` and `GET /rate-limits`. Anything else answers with a `403` that names the scope it needed:",
          },
          {
            type: "code",
            code: `{ "error": "This API key doesn't have the user:dbs scope", "scope": "user:dbs" }`,
          },
        ],
      },
      {
        id: "good-habits",
        title: "Good habits",
        blocks: [
          {
            type: "list",
            items: [
              "Make **one key per tool or script**, with only the scopes it needs. If one leaks, you revoke just that one.",
              "**Revoke** a key the moment you stop using it. The dashboard shows when each was last used.",
              "Keys can't make or revoke other keys. That always needs a login in the dashboard.",
              "Never put a key in a public web page, anyone can read it.",
            ],
          },
        ],
      },
      {
        id: "database-keys",
        title: "Database keys",
        blocks: [
          {
            type: "p",
            text: "A **database key** (it starts with `kilndb_`) belongs to one database and is made for running queries on it. It can't see passwords, change settings or reach anything else, so it's the safer thing to give to an app. Owners make them on the database page, under **Keys**.",
          },
          {
            type: "code",
            code: `curl -X POST https://api.kilndb.com/db/YOUR_DB_ID/query \\
  -H "Authorization: Bearer kilndb_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"sql":"SELECT now()"}'`,
          },
          {
            type: "note",
            text: "A database key can run any query on its database, including deleting data. Keep it in server code, and only put one in a web page for a database whose data you're happy to expose.",
            tone: "warn",
          },
        ],
      },
      {
        id: "rate-limits",
        title: "Rate limits",
        blocks: [
          {
            type: "p",
            text: "Each key has its own allowance of requests per minute, and every response says where you stand in the `X-RateLimit-Limit`, `X-RateLimit-Remaining` and `X-RateLimit-Reset` headers. Past the limit you get a `429` with a `Retry-After` header. See [Limits](/docs/guides/limits#rate-limits) for the numbers.",
          },
        ],
      },
    ],
  },

  {
    slug: "databases",
    title: "Databases",
    summary:
      "Create PostgreSQL, MySQL, MongoDB, Redis, ClickHouse or SQLite databases, connect, query, share, watch and move them.",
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
              [
                "MySQL",
                "Relational data, apps that expect MySQL",
                "Database `kiln`, user `kiln`. The first start can take up to a minute.",
              ],
              ["MongoDB", "Documents", "User `kiln`"],
              ["Redis", "Caching, queues, counters", "Password protected"],
              [
                "ClickHouse",
                "Analytics over lots of rows",
                "Reached over HTTP. Uses more memory.",
              ],
              [
                "SQLite",
                "Small apps, simple storage",
                "Runs libSQL over HTTP, only reachable from Kiln itself for now",
              ],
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
            text: "In the dashboard open **Databases** and click **Create Database**. Pick a name and a type, press **Create database**, and watch it start. When it's ready you land on its page. Every database gets a random id like `a1b2c3d4e5`, and you can change the id and name later from its settings.",
          },
          {
            type: "code",
            title: "Or with the API",
            code: `curl -X POST https://api.kilndb.com/db/create \\
  -H "Authorization: Bearer kiln_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"name":"my-app-db","type":"postgres"}'`,
          },
          {
            type: "note",
            text: "The `type` is one of `postgres`, `mysql`, `mongo`, `redis`, `clickhouse` or `sqlite`.",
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

# MySQL
mysql://kiln:PASSWORD@HOST:PORT/kiln

# MongoDB
mongodb://kiln:PASSWORD@HOST:PORT

# Redis
redis://:PASSWORD@HOST:PORT

# ClickHouse (HTTP)
http://kiln:PASSWORD@HOST:PORT`,
          },
          {
            type: "note",
            text: "For MongoDB, add `?authSource=admin` to the connection string if your driver asks for it.",
          },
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
            text: "MySQL, ClickHouse, Redis and MongoDB use the **Console** on the database page: SQL for MySQL and ClickHouse, a single command for Redis, or a small JSON body for MongoDB.",
          },
        ],
      },
      {
        id: "query-api",
        title: "Query from the API",
        blocks: [
          {
            type: "p",
            text: "`POST /db/<id>/query` runs a query for you. The body depends on the database type.",
          },
          {
            type: "table",
            head: ["Type", "Request body"],
            rows: [
              [
                "PostgreSQL, MySQL, SQLite",
                '`{"sql": "SELECT 1", "params": []}`',
              ],
              ["ClickHouse", '`{"sql": "SELECT 1"}`'],
              ["Redis", '`{"command": ["SET", "key", "value"]}`'],
              [
                "MongoDB",
                '`{"collection": "users", "op": "find", "filter": {}}`',
              ],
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
        id: "browser",
        title: "Querying from a web page",
        blocks: [
          {
            type: "p",
            text: "Browsers only let a page call another site if that site allows it. To call the query endpoint from your own page, the owner adds the page's address under **Allowed origins** on the database page, for example `https://example.com` or `http://localhost:3000`. Pages that aren't on the list are refused.",
          },
          {
            type: "code",
            code: `const res = await fetch("https://api.kilndb.com/db/YOUR_DB_ID/query", {
  method: "POST",
  headers: {
    Authorization: "Bearer kilndb_YOUR_KEY",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ sql: "SELECT now()" }),
});
const data = await res.json();`,
          },
          {
            type: "note",
            text: "Use a [database key](/docs/guides/api-keys#database-keys) for this, never your account key. Anyone who can open the page can read the key, so only do it when the data is meant to be public.",
            tone: "warn",
          },
        ],
      },
      {
        id: "realtime",
        title: "Realtime with WebSockets",
        blocks: [
          {
            type: "p",
            text: "Instead of one request per query, open one WebSocket to `wss://api.kilndb.com/db/<id>/ws` and keep it open. You can run queries through it, and send and receive messages on named **channels** the moment they happen, which is how you keep several pages or apps in sync.",
          },
          {
            type: "code",
            code: `const ws = new WebSocket("wss://api.kilndb.com/db/YOUR_DB_ID/ws");

ws.onopen = () => ws.send(JSON.stringify({ type: "auth", key: "kilndb_YOUR_KEY" }));

ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.type === "ready") {
    ws.send(JSON.stringify({ type: "subscribe", channel: "chat", replay: true }));
    ws.send(JSON.stringify({ type: "publish", channel: "chat", data: { text: "hi" } }));
    ws.send(JSON.stringify({ type: "query", id: 1, body: { sql: "SELECT now()" } }));
  }
  if (m.type === "message") console.log(m.channel, m.data);
  if (m.type === "result") console.log(m.id, m.rows);
};`,
          },
          {
            type: "table",
            head: ["You send", "What happens"],
            rows: [
              [
                '`{type:"auth", key}`',
                "Logs in with a database key (`kilndb_…`) or an account key with `user:dbs`. Send it first.",
              ],
              [
                '`{type:"subscribe", channel, replay?}`',
                "Start receiving a channel. With `replay: true` you also get its last saved message.",
              ],
              ['`{type:"unsubscribe", channel}`', "Stop receiving it."],
              [
                '`{type:"publish", channel, data, retain?}`',
                "Sends `data` to everyone else listening. `retain: true` saves it as the channel's current state, `data: null` clears it.",
              ],
              [
                '`{type:"query", id, body}`',
                'Runs a query, `body` is the same as for `POST /db/<id>/query`. The answer is `{type:"result", id, …}` or `{type:"error", id, …}`.',
              ],
              [
                '`{type:"ping"}`',
                'Answered with `{type:"pong"}`. Send one every 25 seconds or so on a quiet connection.',
              ],
            ],
          },
          {
            type: "list",
            items: [
              'Messages from others arrive as `{type:"message", channel, data, from, ts}`. You don\'t get your own back.',
              "Channel names are 1 to 64 letters, numbers and `_ . : -`. Each message can be up to 32 KB, you can listen to 50 channels at once, and a database can save 100 channels.",
              "Websites need to be listed under **Allowed origins**, and must use a database key, the same as for queries.",
              "Up to 100 connections per database. Too many messages too fast get an error and then a disconnect.",
            ],
          },
          {
            type: "note",
            text: "Saved state survives restarts, but it's meant for live state like positions, scores or presence. Keep your real data in the database and read and write it with `query`.",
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
        id: "metrics",
        title: "Metrics",
        blocks: [
          {
            type: "p",
            text: "The **Metrics** panel on a database page charts its CPU and memory use against its limits, over the last hour, 6 hours, day or week. Anyone the database is shared with can see it. The numbers are kept for 7 days.",
          },
        ],
      },
      {
        id: "sharing",
        title: "Sharing a database",
        blocks: [
          {
            type: "p",
            text: "Open a database, scroll to **Sharing** and click **Create invite link**. Send the link to the person. It works once and expires after 7 days. They log in, accept, and the database appears in their list.",
          },
          {
            type: "table",
            head: ["Role", "What they can do"],
            rows: [
              [
                "Member",
                "Use the database: see its credentials, start, pause, restart, query it and see its metrics. They can leave at any time.",
              ],
              [
                "Manager",
                "Everything a member can, plus rename it, change its id, set allowed origins and invite other people.",
              ],
              [
                "Owner",
                "Everything, plus delete it, remove people, make database keys, set the Discord webhook, and promote a member to manager.",
              ],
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
          {
            type: "p",
            text: "A database can be shared with up to 10 people, counting invites that haven't been used yet.",
          },
        ],
      },
      {
        id: "notifications",
        title: "Discord notifications",
        blocks: [
          {
            type: "p",
            text: "Owners can send a database's activity to their own Discord channel. In Discord go to **Server Settings -> Integrations -> Webhooks -> New Webhook**, pick a channel and copy the URL. Paste it into **Discord webhook** on the database page. Kiln sends a test message to confirm it works.",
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
      {
        id: "railway",
        title: "Moving a database from Railway",
        blocks: [
          {
            type: "p",
            text: "On the **Databases** page choose **Migrate from Railway** and paste the database's **public** URL: in Railway, open the database, then **Variables**, and copy the one ending in `PUBLIC_URL` (`DATABASE_PUBLIC_URL` for PostgreSQL). The private `.railway.internal` address only works inside Railway, so Kiln can't use it.",
          },
          {
            type: "list",
            items: [
              "Kiln checks the address is a Railway one and that the database is online, then shows what it found: the type, version, size and how many tables, collections or keys it has.",
              "You press **Start migration**, and a progress bar follows the copy. You can leave the page, it keeps going, and you can press **Cancel** at any time.",
              "The data lands in a new database called **Railway Migration #1** (the next one is #2, and so on). If the copy fails or is cancelled, the half-made database is deleted.",
            ],
          },
          {
            type: "table",
            head: ["Type", "What comes across", "What doesn't"],
            rows: [
              [
                "PostgreSQL",
                "Tables, data, indexes and constraints",
                "Extensions Kiln can't install",
              ],
              [
                "MySQL",
                "Tables, data, views, routines, triggers and events",
                "Who they belong to (that is reset)",
              ],
              [
                "MongoDB",
                "Every database's collections, documents and indexes",
                "Views and collection settings like validators",
              ],
              [
                "Redis",
                "Every key, with its expiry",
                "Keys a different Redis version can't restore",
              ],
            ],
          },
          {
            type: "note",
            text: "Kiln only reads from Railway, nothing there is changed. The URL contains your password, so it's used for the copy and then forgotten: it's never saved or logged. A migration can move up to 5 GB, one at a time.",
          },
        ],
      },
    ],
  },

  {
    slug: "cdn",
    title: "CDN",
    summary:
      "Upload images, video, audio, documents and more, and get fast links to them.",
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
          {
            type: "note",
            text: "A key needs the `user:cdn` scope to upload.",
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
        id: "storage",
        title: "Your storage",
        blocks: [
          {
            type: "p",
            text: "Your plan includes an amount of CDN storage, and the dashboard shows how much you've used. A file counts by its stored size, so a converted image counts as the smaller version it becomes. When you're full, uploads are refused until you delete something. See [Limits](/docs/guides/limits).",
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
          {
            type: "p",
            text: "On the CDN page, click a size under any file to copy its link.",
          },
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
    summary:
      "Run a container from a GitHub or Codeberg repo. Add a kiln.yml or kiln.toml and Kiln builds and hosts it.",
    sections: [
      {
        id: "overview",
        title: "How it works",
        blocks: [
          { type: "p", text: "Pick a repo and Kiln does the rest:" },
          {
            type: "list",
            items: [
              "Clones your repo",
              "Reads your config file (`kiln.yml` or `kiln.toml`)",
              "Builds your Dockerfile, or pulls the image you named",
              "Starts the container and gives it a web address",
            ],
          },
          {
            type: "p",
            text: "You watch the build and the app's output live in the dashboard, and the metrics show how it's doing.",
          },
        ],
      },
      {
        id: "requirements",
        title: "What your repo needs",
        blocks: [
          {
            type: "list",
            items: [
              "A repo on **GitHub** or **Codeberg**. Public repos work with just their address, and private repos work once you connect your account.",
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
            text: "Open **Apps** and click **Create App**. First choose a repository, then the page scrolls down to the name and branch. Press **Create and deploy**, wait for the short loading screen, and you land on your new app's page with the build log.",
          },
          {
            type: "table",
            head: ["Tab", "Use it for"],
            rows: [
              [
                "GitHub",
                "Repos from your GitHub account, private ones too. The first time you connect GitHub you choose which repositories Kiln can see.",
              ],
              [
                "Codeberg",
                "Repos from your Codeberg account, private ones too. Press **Connect Codeberg** once to let Kiln list them.",
              ],
              [
                "Public repo URL",
                "Any public repo, as `https://github.com/owner/repo` or `https://codeberg.org/owner/repo`. No account connection needed.",
              ],
            ],
          },
          {
            type: "code",
            title: "Or with the API",
            code: `# a public repo (GitHub or Codeberg)
curl -X POST https://api.kilndb.com/apps \\
  -H "Authorization: Bearer kiln_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"name":"my-bot","repo":"https://github.com/you/your-app"}'

# a repo from your connected GitHub (ids from GET /github and GET /github/repos)
  -d '{"name":"my-bot","github":{"installationId":"123","repoId":"456"}}'

# a repo from your connected Codeberg (id from GET /codeberg/repos)
  -d '{"name":"my-bot","codeberg":{"repoId":"789"}}'`,
          },
        ],
      },
      {
        id: "private",
        title: "Private repos",
        blocks: [
          {
            type: "list",
            items: [
              "**GitHub** uses the Kiln GitHub App, which only gets read access to the repositories you pick. Choose **Only select repositories** when you install it, and change the list any time from the Connect screen or in GitHub's settings.",
              "**Codeberg** uses a read-only connection to your account, used to list your repos and clone the one you pick.",
              "Kiln mints a fresh, short-lived access for every deploy, and never stores your code's secrets.",
            ],
          },
          {
            type: "note",
            text: "If you log in with Codeberg only, connect GitHub in **Settings -> Account -> Connections** first to use your private GitHub repos.",
          },
        ],
      },
      {
        id: "config",
        title: "The config file",
        blocks: [
          {
            type: "p",
            text: "Use whichever format you prefer. They mean the same thing.",
          },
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
              [
                "Port your app listens on",
                "`run.port`",
                "`kiln.port`",
                "required",
              ],
              [
                "Start command",
                "`run.command`",
                "`kiln.command`",
                "the image's own",
              ],
              ["Environment variables", "`run.env`", "`[kiln.env]`", "none"],
              ["Memory", "`resources.memory`", "`kiln.memory`", "256m"],
              ["CPU", "`resources.cpu`", "`kiln.cpu`", "0.5"],
              [
                "Dockerfile path",
                "`build.dockerfile`",
                "`kiln.dockerfile`",
                "Dockerfile",
              ],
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
            text: "Each app can use up to 1 GB of memory and 1 CPU. If you ask for more, it's lowered to that. A Dockerfile can't start with a `# syntax=` line.",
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
          {
            type: "note",
            text: "To use a database from your app, put its connection string in a variable. Apps can't run database servers inside themselves, a PostgreSQL, MySQL, MongoDB, Redis or similar server in your image is stopped. Make a Kiln database instead.",
            tone: "warn",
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
        id: "auto-deploy",
        title: "Deploy on every push",
        blocks: [
          {
            type: "table",
            head: ["Where the repo came from", "Deploy on push"],
            rows: [
              [
                "GitHub tab",
                "Automatic. Kiln redeploys whenever you push to the app's branch. Switch it on or off with **Deploy on push** on the app page.",
              ],
              [
                "Codeberg tab or a Codeberg URL",
                "Add a webhook once in the repo's **Settings -> Webhooks -> Forgejo**, using the URL and secret on the app page. Pushes to the app's branch then redeploy it.",
              ],
              ["A public GitHub URL", "Not available. Redeploy by hand."],
            ],
          },
        ],
      },
      {
        id: "domains",
        title: "Custom domains",
        blocks: [
          {
            type: "p",
            text: "Open an app, then **Domains**, and enter a domain you own, like `app.example.com`. Kiln shows two DNS records to add at your DNS provider:",
          },
          {
            type: "table",
            head: ["Record", "Name", "Value"],
            rows: [
              [
                "TXT",
                "`_kiln-challenge.app.example.com`",
                "`kiln-verify=` followed by the code shown in Kiln, proves you own it",
              ],
              [
                "CNAME",
                "`app.example.com`",
                "your app's Kiln address, shown on the page",
              ],
            ],
          },
          {
            type: "list",
            items: [
              "Kiln checks every few minutes, or press **Check now** after you've added them.",
              "When both records are right, a certificate is set up for you and the domain goes live. This can take a few minutes.",
              "A root domain like `example.com` can't have a CNAME with most DNS providers. Use a subdomain such as `www`, or a provider that supports CNAME flattening.",
              "Deleting an app removes its domains.",
            ],
          },
          {
            type: "note",
            text: "Custom domains may be limited while Kiln is in beta, and they only work if they're switched on for this server.",
          },
        ],
      },
      {
        id: "metrics",
        title: "Metrics",
        blocks: [
          {
            type: "p",
            text: "The **Metrics** panel on the app page charts requests, errors, response time (average and slowest 5%), bandwidth, CPU and memory against your limits, for the last hour, 6 hours, day or week. Samples are kept for 7 days.",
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
              "Uploading a folder instead of linking a repo",
              "Persistent storage and raw TCP ports",
              "Repos from hosts other than GitHub and Codeberg",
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
                "The repo is private and not connected, or the URL or branch is wrong",
                "Connect the account that owns it, or make the repo public, and check the branch name",
              ],
              [
                "Your GitHub connection expired",
                "Kiln's access to your GitHub needs refreshing",
                "On Create App choose the GitHub tab and press Connect GitHub",
              ],
              [
                "Your Codeberg connection expired",
                "Kiln's access to your Codeberg needs refreshing (it lapses if it isn't used for about a month)",
                "On Create App choose the Codeberg tab and press Connect Codeberg",
              ],
              [
                "Linked before Kiln moved to a GitHub App",
                "An older app that still uses the previous GitHub connection",
                "Connect GitHub again, Kiln relinks your apps",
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
                "The app was stopped for running a database",
                "A database server is inside the image or config",
                "Use a Kiln database and connect to it with a variable",
              ],
              [
                "This app isn't responding (page)",
                "Nothing is listening on your configured port",
                "Bind to `0.0.0.0` and match `port` in your config",
              ],
              [
                "Unknown key ...",
                "A setting name is misspelled",
                "Compare with the table above",
              ],
            ],
          },
        ],
      },
      {
        id: "example",
        title: "A complete example",
        blocks: [
          {
            type: "p",
            text: "A tiny app that answers every request with `ok`. Three files in a repo are enough.",
          },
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
    summary:
      "What your plan includes, every size and time limit, and the rate limits.",
    sections: [
      {
        id: "plans",
        title: "Plans",
        blocks: [
          {
            type: "p",
            text: "Your plan decides how many databases and apps you can have, and how much CDN storage. Your own numbers, and how much you've used, are on the dashboard Overview and in `GET /usage`.",
          },
          {
            type: "table",
            head: ["Plan", "Databases", "Apps", "CDN storage"],
            rows: [
              ["Standard (everyone)", "5", "3", "1 GB"],
              ["Beta", "More, set by us", "More, set by us", "More, set by us"],
              ["Admin", "Unlimited", "Unlimited", "Unlimited"],
            ],
          },
          {
            type: "note",
            text: "The standard numbers are where accounts start. We can change a plan, or give one account different limits, so check your dashboard for yours. When you reach a limit, creating more is refused until you delete something. Nothing you already have is removed.",
          },
        ],
      },
      {
        id: "all",
        title: "Everything else",
        blocks: [
          {
            type: "table",
            head: ["Area", "Limit"],
            rows: [
              [
                "Databases",
                "256 MB of memory and 0.5 CPU each (MySQL 512 MB, ClickHouse 1 GB)",
              ],
              ["Database queries", "15 seconds and 1000 rows"],
              [
                "Sharing",
                "10 people per database, invites work once and expire after 7 days",
              ],
              ["Database keys", "10 per database"],
              ["API keys", "10 per account"],
              [
                "CDN uploads",
                "Images 10 MB, video 100 MB, audio 50 MB, documents 25 MB, fonts 5 MB, archives 100 MB",
              ],
              ["App resources", "Up to 1 GB of memory and 1 CPU each"],
              ["App builds", "10 minutes, repo up to 200 MB"],
              ["App variables", "50, each up to 4096 characters"],
              ["App disk", "`/tmp` only, 128 MB"],
              ["Railway migration", "5 GB, one at a time"],
            ],
          },
          {
            type: "note",
            text: "These limits may change as Kiln grows. This page is kept up to date.",
          },
        ],
      },
      {
        id: "rate-limits",
        title: "Rate limits",
        blocks: [
          {
            type: "p",
            text: "To keep things fast for everyone, requests are limited per minute. The limits count per API key (or per login in the browser), and all requests from one address share an overall ceiling.",
          },
          {
            type: "table",
            head: ["What", "Per minute"],
            rows: [
              ["Everything, from one IP address", "600"],
              ["Reading (lists, pages)", "240"],
              ["Changing things (create, edit, delete)", "90"],
              ["Database queries", "120"],
              ["CDN uploads", "30"],
              ["New databases, apps, deploys and migrations", "12"],
              ["Logging in and invite links, per IP", "30"],
            ],
          },
          {
            type: "p",
            text: "Every response includes `X-RateLimit-Limit`, `X-RateLimit-Remaining` and `X-RateLimit-Reset` (seconds until the minute starts over). Past the limit you get a `429` with a `Retry-After` header, so wait that many seconds and try again.",
          },
          {
            type: "p",
            text: "Your current usage of each limit is on the **Rate limits** page in the dashboard, and in `GET /rate-limits`, which doesn't count against them.",
          },
        ],
      },
    ],
  },
];
