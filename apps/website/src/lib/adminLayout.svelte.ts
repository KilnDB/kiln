const KEY = "kiln_admin_layout";

export type AdminLayout = "grid" | "list";

function saved(): AdminLayout {
    try {
        return typeof localStorage !== "undefined" && localStorage.getItem(KEY) === "list" ? "list" : "grid";
    } catch {
        return "grid";
    }
}

export const adminLayout = $state<{ value: AdminLayout }>({ value: saved() });

export function setAdminLayout(value: AdminLayout) {
    adminLayout.value = value;
    try {
        localStorage.setItem(KEY, value);
    } catch {}
}
