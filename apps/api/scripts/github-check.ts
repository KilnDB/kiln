import { env } from "../lib/env";
import { appJwt, githubEnabled } from "../lib/services/github-app";

if (!githubEnabled()) {
  console.log(
    "One or more GITHUB_APP_* values (or GITHUB_WEBHOOK_SECRET) are empty in apps/api/.env",
  );
  process.exit(1);
}

const call = async (path: string, token: string, init: RequestInit = {}) => {
  const res = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "kiln",
    },
  });
  return {
    status: res.status,
    data: (await res.json().catch(() => null)) as any,
  };
};

let jwt: string;
try {
  jwt = appJwt();
} catch (e) {
  console.log(
    "The private key can't be read:",
    e instanceof Error ? e.message : e,
  );
  process.exit(1);
}

const app = await call("/app", jwt);
console.log(`GET /app -> ${app.status}`, app.data?.slug ?? app.data?.message);

const installs = await call("/app/installations", jwt);
console.log(`installations -> ${installs.status}`);
for (const i of installs.data ?? []) {
  console.log(
    `  ${i.id}  ${i.account?.login}  (${i.repository_selection} repos)`,
  );
}

const first = installs.data?.[0];
if (first) {
  const minted = await call(
    `/app/installations/${first.id}/access_tokens`,
    jwt,
    {
      method: "POST",
      body: JSON.stringify({ permissions: { contents: "read" } }),
    },
  );
  console.log(
    `token for ${first.account?.login} -> ${minted.status}`,
    minted.data?.message ?? "ok",
  );
}

console.log(`app id ${env.GITHUB_APP_ID}, slug ${env.GITHUB_APP_SLUG}`);
process.exit(0);
