export const API = "https://api.kilndb.com";

export type User = { login: string; avatar_url: string; role: string | null; tos_accepted: boolean };

export const auth = $state<{ user: User | null; loading: boolean }>({
    user: null,
    loading: true,
});

function normalize(raw: any): User | null {
    const d = raw?.user ?? raw;
    if (!d) return null;
    const login = d.login ?? d.username ?? d.name;
    const avatar_url = d.avatar_url ?? d.avatarUrl ?? d.avatar ?? d.picture ?? "";
    const role = typeof d.role === "string" ? d.role : null;
    const tos_accepted = d.tos_accepted === true;
    return login ? { login, avatar_url, role, tos_accepted } : null;
}

function saveLocal(user: User) {
    try {
        localStorage.setItem("kiln_user", JSON.stringify(user));
    } catch {}
}

function readLocal(): User | null {
    try {
        return normalize(JSON.parse(localStorage.getItem("kiln_user") ?? "null"));
    } catch {
        return null;
    }
}

function clearLocal() {
    try {
        localStorage.removeItem("kiln_user");
    } catch {}
}

export async function loadUser() {
    const params = new URLSearchParams(location.search);
    const login = params.get("login") ?? params.get("username");
    if (login) {
        const user: User = {
            login,
            avatar_url: params.get("avatar_url") ?? params.get("avatar") ?? "",
            role: null,
            tos_accepted: false,
        };
        auth.user = user;
        saveLocal(user);
        history.replaceState({}, "", location.pathname);
        auth.loading = false;
        return;
    }

    try {
        const res = await fetch(`${API}/auth/me`, { credentials: "include" });
        if (res.ok) {
            const user = normalize(await res.json());
            auth.user = user;
            if (user) saveLocal(user);
        } else {
            auth.user = readLocal();
        }
    } catch (err) {
        console.error("[kiln] /auth/me failed:", err);
        auth.user = readLocal();
    } finally {
        auth.loading = false;
    }
}

export async function acceptTerms(): Promise<string | null> {
    try {
        const res = await fetch(`${API}/auth/accept-terms`, { method: "POST", credentials: "include" });
        if (!res.ok) {
            const data = await res.json().catch(() => null);
            return data?.error ?? `Request failed (${res.status})`;
        }
        if (auth.user) {
            auth.user.tos_accepted = true;
            saveLocal(auth.user);
        }
        return null;
    } catch {
        return "Couldn't reach Kiln, try again";
    }
}

export async function logout() {
    try {
        await fetch(`${API}/auth/logout`, { method: "POST", credentials: "include" });
    } catch (err) {
        console.error("[kiln] /auth/logout failed:", err);
    }
    clearLocal();
    auth.user = null;
}

export function clearUser() {
    clearLocal();
    auth.user = null;
}