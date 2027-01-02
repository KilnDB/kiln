import type { IconName } from "./icons";

export const REPO = "https://github.com/KilnDB/kiln";

export type NavLink = {
  label: string;
  href: string;
  description?: string;
  icon?: IconName;
  badge?: string;
  external?: boolean;
};

export type NavGroup = { title?: string; links: NavLink[] };

export type NavMenu = {
  label: string;
  groups: NavGroup[];
  match?: string[];
  footer?: { label: string; href: string };
};

export const menus: NavMenu[] = [
  {
    label: "Product",
    match: ["/product"],
    groups: [
      {
        title: "Platform",
        links: [
          {
            label: "Databases",
            href: "/product/databases",
            icon: "database",
            description:
              "Postgres, MySQL, MongoDB, Redis, ClickHouse and SQLite in a few clicks",
          },
          {
            label: "Apps",
            href: "/product/apps",
            icon: "box",
            description:
              "Deploy a Git repo with a Dockerfile, right next to your database",
          },
          {
            label: "CDN",
            href: "/product/cdn",
            icon: "image",
            description:
              "Images, video, audio, documents and fonts, served fast",
          },
          {
            label: "Migrations",
            href: "/product/migrations",
            icon: "migrate",
            description: "Move a database over from Railway",
          },
        ],
      },
      {
        title: "Live",
        links: [
          {
            label: "Streaming",
            href: "/product/streaming",
            icon: "radio",
            badge: "New",
            description:
              "Go live from OBS over WHIP and embed the player anywhere",
          },
          {
            label: "Realtime",
            href: "/product/realtime",
            icon: "zap",
            badge: "New",
            description:
              "Publish and subscribe on any database with WebSockets or event streams",
          },
        ],
      },
    ],
    footer: { label: "See everything Kiln does", href: "/product" },
  },
  {
    label: "Developers",
    groups: [
      {
        title: "Learn",
        links: [
          {
            label: "Getting started",
            href: "/docs/guides/getting-started",
            icon: "rocket",
            description: "Make an account and your first database",
          },
          {
            label: "API keys and scopes",
            href: "/docs/guides/api-keys",
            icon: "key",
            description: "Give a key only the access it needs",
          },
          {
            label: "Limits",
            href: "/docs/guides/limits",
            icon: "gauge",
            description: "What each plan includes and how rate limits work",
          },
        ],
      },
      {
        title: "Reference",
        links: [
          {
            label: "API reference",
            href: "/docs/api",
            icon: "terminal",
            description: "Every endpoint, with examples you can try",
          },
          {
            label: "OpenAPI spec",
            href: "/docs/openapi.json",
            icon: "file",
            description: "The whole API as a file for your tools",
          },
          {
            label: "Open source",
            href: REPO,
            icon: "branch",
            external: true,
            description: "Read the code, report a bug or send a pull request",
          },
        ],
      },
    ],
    footer: { label: "Browse the docs", href: "/docs" },
  },
  {
    label: "Resources",
    match: ["/legal"],
    groups: [
      {
        title: "Company",
        links: [
          {
            label: "About",
            href: "/#about",
            icon: "info",
            description: "What Kiln is and why it exists",
          },
          {
            label: "Features",
            href: "/#features",
            icon: "sparkles",
            description: "Everything that comes with an account",
          },
          {
            label: "Discord",
            href: "/discord",
            icon: "message",
            description: "Ask a question or tell us what you're building",
          },
        ],
      },
      {
        title: "Legal",
        links: [
          { label: "Terms of Service", href: "/legal/terms", icon: "scale" },
          { label: "Privacy Policy", href: "/legal/privacy", icon: "lock" },
          {
            label: "Acceptable Use",
            href: "/legal/acceptable-use",
            icon: "shield",
          },
          { label: "Copyright", href: "/legal/copyright", icon: "copyright" },
          { label: "Security", href: "/legal/security", icon: "shield" },
        ],
      },
    ],
  },
];

export const plainLinks: { label: string; href: string }[] = [
  { label: "Docs", href: "/docs" },
];
