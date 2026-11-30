<<<<<<< HEAD
<p align="center">
  <img src="./images/kiln-design_nobg.png" alt="Kiln" width="140" />
</p>
=======

<h1 align="center">kiln</h1>

<p align="center">
  <b>Databases, apps and a CDN, without the setup.</b><br />
  Spin up a database in seconds, deploy straight from GitHub, and share it with friends.
</p>

<p align="center">
  <a href="https://kilndb.com">Website</a> ·
  <a href="https://kilndb.com/docs">Docs</a> ·
  <a href="#roadmap">Roadmap</a> ·
  <a href="#running-locally">Run it locally</a>
</p>

<p align="center">
  <img alt="Bun" src="https://img.shields.io/badge/Bun-000000?logo=bun&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white" />
  <img alt="Svelte" src="https://img.shields.io/badge/Svelte_5-FF3E00?logo=svelte&logoColor=white" />
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white" />
  <img alt="Docker" src="https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white" />
</p>

---

Kiln is a hosting platform that makes running databases and apps simple. It's in beta: beta testers get early access and higher limits while the platform grows.

## What you get

### Databases

- **Postgres, Redis, MongoDB and SQLite** (libSQL), each in its own container
- Pause, start, restart, rename and delete from the dashboard
- A built-in **studio** with an SQL editor and a table editor
- **Sharing** through invite links, up to 10 people per database, as member or manager
- A **Discord webhook** per database, plus allowed websites and database keys for browser use
- Charts for CPU, memory, network, connections and storage

### Apps

- Deploy from a **GitHub repo** with a `kiln.yml` or `kiln.toml`, using your Dockerfile or a ready-made image
- **Push to deploy**, environment variables, and build and run logs
- Use **your own domain** with a CNAME, HTTPS included
- Sandboxed containers: read-only, no extra privileges, on their own network
- Charts for requests, traffic, response time, CPU and memory

### CDN

- Upload images (resized to WebP), video, audio, documents, fonts and zips
- Served from a CDN server with range request support

### Around it all

- An **activity log** of sign-ins and changes, with a notification bell
- Plans with limits per account, a beta role, and admin tools

```yaml
# kiln.yml: all an app needs
build:
  dockerfile: Dockerfile
run:
  port: 3000
```

## How it fits together

```mermaid
flowchart LR
    You([You]) --> Web["Dashboard<br/>SvelteKit"]
    Web --> API["API<br/>Bun"]
    API --> Meta[("Kiln's own<br/>Postgres")]
    API --> DBs["Database containers<br/>Postgres · Redis · Mongo · SQLite"]
    API --> Runner["Runner<br/>builds and runs apps"]
    API --> Proc["Image processor"] --> Files[("Files")] --> CDN["CDN server"]
    Visitors([Visitors]) --> Runner
    Runner --> Apps["App containers"]
```

| Folder                 | What it is                                        |
| ---------------------- | ------------------------------------------------- |
| `apps/website`         | The site, docs and dashboard (SvelteKit)          |
| `apps/api`             | The API and everything behind the dashboard       |
| `apps/runner`          | Builds app containers and proxies traffic to them |
| `apps/cdn`             | Serves uploaded files                             |
| `apps/image-processor` | Resizes and stores uploads                        |
| `apps/database`        | Kiln's own Postgres (Docker Compose)              |

## Running locally

You need [Bun](https://bun.com), Docker (with the `docker-buildx` plugin) and a GitHub OAuth app for login.

```bash
bun install

# Kiln's own Postgres (set POSTGRES_PASSWORD in apps/database/.env first)
cd apps/database && docker compose up -d && cd ../..

# copy .env.example to .env in each app and fill it in
# then start everything:
bun run dev
```

The settings you will most likely need:

| Setting                                                           | What it's for                                        |
| ----------------------------------------------------------------- | ---------------------------------------------------- |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_REDIRECT_URI` | Logging in with GitHub                               |
| `RUNNER_API_KEY`                                                  | Shared secret between the API and the runner         |
| `APP_SECRET_KEY`                                                  | Encrypts app environment variables and GitHub tokens |
| `GITHUB_WEBHOOK_SECRET`                                           | Push-to-deploy                                       |
| `DB_PUBLIC_HOST`, `DB_INTERNAL_HOST`                              | Connection strings for hosted databases              |
| `CLOUDFLARE_*`, `APPS_DOMAIN`                                     | Optional, for custom domains                         |

Each app has a `.env.example` listing everything it reads. Generate secrets with `openssl rand -hex 24`.

Kiln uses Bun across the whole project, and almost everything is TypeScript.

## Roadmap

- [x] Databases for four engines, with sharing and webhooks
- [x] CDN hosting
- [x] App hosting with push-to-deploy and custom domains
- [x] Metrics, activity log and notifications
- [ ] Persistent volumes and folder uploads for apps
- [ ] Read-only database keys
- [ ] Custom domains for the CDN
- [ ] More database engines
- [ ] Pricing tiers from free to enterprise, with monthly and yearly billing

## Contributing

Pull requests are welcome. Open an issue first for anything big so we can talk it through.

## Security

Found a vulnerability? Please report it through [the security page](https://kilndb.com/legal/security) instead of opening a public issue.
"crack my buns" - brock
