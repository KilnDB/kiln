export type Provider = {
  id: "github" | "google" | "codeberg";
  label: string;
  enabled: boolean;
  href: (api: string) => string;
};

// planning to support google and codeberg login too; TODO(brody)
export const PROVIDERS: Provider[] = [
  {
    id: "github",
    label: "GitHub",
    enabled: true,
    href: (api) => `${api}/auth/github`,
  },
  {
    id: "codeberg",
    label: "Codeberg",
    enabled: true,
    href: (api) => `${api}/auth/codeberg`,
  },
];
