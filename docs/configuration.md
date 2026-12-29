# Configuration

Each component of Kiln has a configuration file (.env) that must be filled out in order to work correctly.
The reason we currently do not have a full configuration file for the entire repo is because eventaully these components will be running on their own worker/server.

## .env examples

Here are the current as of 12/8/2026 configurations for each component:

To generate secrets, use `openssl rand -hex 24`.

### API

The API's configuration includes the database information, GitHub information, Cloudflare information, and internal secrets.

```
DATABASE_URL=
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
GITHUB_REDIRECT_URI=
FRONTEND_URL=
TRUST_PROXY=true
PROCESSOR_URL=
PROCESSOR_API_KEY=
DB_PUBLIC_HOST=localhost
DB_INTERNAL_HOST=127.0.0.1
MAX_UPLOAD_BYTES=104857600
RUNNER_URL=
RUNNER_API_KEY=
APP_SECRET_KEY=
GITHUB_WEBHOOK_SECRET=
GITHUB_WEBHOOK_URL=
ALLOWED_ORIGINS=
CLOUDFLARE_API_TOKEN=
CLOUDFLARE_ZONE_ID=
APPS_DOMAIN=
GITHUB_APP_ID=
GITHUB_APP_SLUG=
GITHUB_APP_CLIENT_ID=
GITHUB_APP_CLIENT_SECRET=
GITHUB_APP_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----\n...\n-----END RSA PRIVATE KEY-----"
```

### CDN

The CDN's configuration includes the Cloudflare's S3 bucket's secrets, port to host on, and the image processor API key.

```
PORT=4200
PROCESSOR_API_KEY=
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=
```

### Database

The Database's configuration includes the database information as its hosted via a Docker container.

```
DATABASE_URL=postgres://postgres:postgres@localhost:5432/app
POSTGRES_PORT=5432
POSTGRES_PASSWORD=
```

### Image Processor

The image processor's configuration includes the port to host on, the image processors's set API key, the CDN url, max bytes to upload, and the Cloudflare S3 bucket's secrets.

```
PORT=4100
PROCESSOR_API_KEY=
CDN_URL=http://localhost:4200
MAX_UPLOAD_BYTES=10485760
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=
```

### Website

The website's configuration is not made yet and will be made once more is included and made.

```
// TODO
```
