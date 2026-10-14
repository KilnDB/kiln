export function logRequest(
    req: Request,
    url: URL,
    status: number,
    startedAt: number,
    ip: string | null,
) {
    const ms = Math.round(performance.now() - startedAt);
    console.log(
        `${new Date().toISOString()} ${ip ?? "unknown"} ${req.method} ${url.pathname} ${status} ${ms}ms`,
    );
}