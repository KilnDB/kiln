export type RepoChoice =
    | { kind: "github"; installation: string; repoId: string; label: string; private: boolean; defaultBranch: string }
    | { kind: "url"; url: string; label: string; private: false; defaultBranch: "" };

const GH_URL = /^https:\/\/github\.com\/([A-Za-z0-9_.-]{1,39})\/([A-Za-z0-9_.-]{1,100}?)(?:\.git)?\/?$/;

export function parseGithubUrl(value: string): { url: string; label: string } | null {
    const m = GH_URL.exec(value.trim());
    return m ? { url: `https://github.com/${m[1]}/${m[2]}`, label: `${m[1]}/${m[2]}` } : null;
}

export function repoFromParams(q: Pick<URLSearchParams, "get">): RepoChoice | null {
    if (q.get("source") === "url") {
        const parsed = parseGithubUrl(q.get("repoUrl") ?? "");
        return parsed ? { kind: "url", url: parsed.url, label: parsed.label, private: false, defaultBranch: "" } : null;
    }

    const installation = q.get("installation");
    const repoId = q.get("repoId");
    const label = q.get("repo");
    if (!installation || !repoId || !label) return null;

    return {
        kind: "github",
        installation,
        repoId,
        label,
        private: q.get("private") === "1",
        defaultBranch: q.get("defaultBranch") ?? "",
    };
}

export function repoToParams(repo: RepoChoice): Record<string, string | null> {
    return repo.kind === "github"
        ? {
              source: "github",
              installation: repo.installation,
              repoId: repo.repoId,
              repo: repo.label,
              private: repo.private ? "1" : "0",
              defaultBranch: repo.defaultBranch,
              repoUrl: null,
          }
        : {
              source: "url",
              repoUrl: repo.url,
              installation: null,
              repoId: null,
              repo: null,
              private: null,
              defaultBranch: null,
          };
}

export function withParams(
    url: Pick<URL, "pathname" | "search">,
    changes: Record<string, string | null | undefined>,
): string {
    const next = new URLSearchParams(url.search);
    for (const [key, value] of Object.entries(changes)) {
        if (value === null || value === undefined || value === "") next.delete(key);
        else next.set(key, value);
    }
    const query = next.toString();
    return `${url.pathname}${query ? `?${query}` : ""}`;
}

export const newRunId = () => Math.random().toString(36).slice(2, 10);

const runKey = (kind: "db" | "app", run: string) => `kiln:create:${kind}:${run}`;

export function recallRun(kind: "db" | "app", run: string): string | null {
    try {
        return sessionStorage.getItem(runKey(kind, run));
    } catch {
        return null;
    }
}

export function rememberRun(kind: "db" | "app", run: string, id: string) {
    try {
        sessionStorage.setItem(runKey(kind, run), id);
    } catch {}
}

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const smooth = (): ScrollBehavior =>
    typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
