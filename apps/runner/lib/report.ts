import { env } from "./env";

export async function reportDeploy(
    id: string,
    body: { status: "running" | "failed"; error?: string; commit?: { sha: string; subject: string } },
) {
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const res = await fetch(`${env.API_URL}/internal/deploys`, {
                method: "POST",
                headers: { Authorization: `Bearer ${env.RUNNER_API_KEY}`, "Content-Type": "application/json" },
                body: JSON.stringify({ id, ...body }),
                signal: AbortSignal.timeout(10_000),
            });
            if (res.ok) return;
        } catch {}
        await Bun.sleep(2000 * (attempt + 1));
    }
    console.error(`[report] couldn't tell the API how the deploy of ${id} ended`);
}
