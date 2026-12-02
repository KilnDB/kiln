export const C = {
  bg: "#1a1a1a",
  card: "#222222",
  line: "#414141",
  fg: "#ffffff",
  muted: "#ababab",
  accent: "#f0c685",
  accent2: "#bd976e",
  accentText: "#201617",
};

export const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
