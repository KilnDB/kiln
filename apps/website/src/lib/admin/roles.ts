import { api } from "#lib/api.ts";
import { confirmDialog } from "#lib/confirm.svelte.ts";

export type RoleValue = null | "beta" | "admin" | "banned";

export async function changeRole(
    userId: string,
    username: string,
    current: string | null,
    next: RoleValue,
): Promise<boolean> {
    const name = `@${username}`;

    const copy =
        next === "banned"
            ? {
                  title: `Ban ${name}?`,
                  message: "They'll be locked out of the dashboard and the API, and their running databases will be paused.",
                  confirmLabel: "Ban",
                  danger: true,
              }
            : next === "admin"
              ? {
                    title: `Make ${name} an admin?`,
                    message: "Admins can see and change everyone's databases and files.",
                    confirmLabel: "Make admin",
                    danger: true,
                }
              : next === "beta"
                ? {
                      title: `Make ${name} a beta tester?`,
                      message: "They get the beta plan's limits for databases, apps and CDN storage.",
                      confirmLabel: "Make beta",
                      danger: false,
                  }
                : {
                      title: current === "banned" ? `Unban ${name}?` : `Make ${name} a regular member?`,
                      message:
                          current === "banned"
                              ? "They get their access back. Their paused databases stay paused until they start them."
                              : current === "admin"
                                ? "They lose access to the admin area."
                                : "They go back to the standard plan's limits. Nothing they have is deleted.",
                      confirmLabel: current === "banned" ? "Unban" : "Make member",
                      danger: false,
                  };

    if (!(await confirmDialog(copy))) return false;
    await api(`/admin/users/${userId}/role`, { method: "PATCH", json: { role: next } });
    return true;
}
