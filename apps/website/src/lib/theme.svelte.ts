export type ThemeChoice = "dark" | "light" | "system";

const KEY = "kiln_theme";

export const theme = $state<{ choice: ThemeChoice }>({ choice: "dark" });

const prefersLight = () => typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: light)").matches;

function apply(choice: ThemeChoice) {
    const light = choice === "light" || (choice === "system" && prefersLight());
    document.documentElement.dataset.theme = light ? "light" : "dark";
}

export function setTheme(choice: ThemeChoice) {
    theme.choice = choice;
    try {
        localStorage.setItem(KEY, choice);
    } catch {}
    apply(choice);
}

let watching = false;

export function initTheme() {
    let saved: string | null = null;
    try {
        saved = localStorage.getItem(KEY);
    } catch {}

    theme.choice = saved === "light" || saved === "system" ? saved : "dark";
    apply(theme.choice);

    if (!watching && typeof matchMedia === "function") {
        watching = true;
        matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => {
            if (theme.choice === "system") apply("system");
        });
    }
}
