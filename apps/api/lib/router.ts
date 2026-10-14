import type { Handler } from "./http";

type DynamicRoute = {
    method: string;
    regex: RegExp;
    keys: string[];
    handler: Handler;
};

export function createRouter(routes: Record<string, Handler>) {
    const exact = new Map<string, Handler>();
    const dynamic: DynamicRoute[] = [];

    for (const [key, handler] of Object.entries(routes)) {
        const [method, path] = key.split(" ") as [string, string];
        if (!path.includes(":")) {
            exact.set(key, handler);
            continue;
        }
        const keys: string[] = [];
        const pattern = path.replace(/:([A-Za-z_]+)/g, (_, name: string) => {
            keys.push(name);
            return "([^/]+)";
        });
        dynamic.push({ method, regex: new RegExp(`^${pattern}$`), keys, handler });
    }

    return function match(method: string, pathname: string) {
        const handler = exact.get(`${method} ${pathname}`);
        if (handler) return { handler, params: {} as Record<string, string> };

        for (const route of dynamic) {
            if (route.method !== method) continue;
            const m = route.regex.exec(pathname);
            if (!m) continue;
            try {
                const params: Record<string, string> = {};
                route.keys.forEach((key, i) => {
                    params[key] = decodeURIComponent(m[i + 1]!);
                });
                return { handler: route.handler, params };
            } catch {
                return null; // malformed %-encoding
            }
        }
        return null;
    };
}