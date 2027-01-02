export const content = {
  brand: "kiln",
  nav: [
    { label: "Home", href: "#top" },
    { label: "About", href: "#about" },
    { label: "Features", href: "#features" },
    { label: "Docs", href: "/docs" },
  ],
  hero: {
    title: "kiln.",
    tagline: ["fired up.", "built by hand.", "ready to ship."],
  },
  about: [
    {
      title: "What is Kiln?",
      body: [
        "Kiln is a all-in-one platform for hosting your own databases and CDN, giving you control over your data and content.",
        "Built for flexible infrastructure that adapts to your needs.",
      ],
    },
    {
      title: "Open source - community driven",
      body: ["Kiln is open to pull requests by others to help get this done."],
      link: {
        label: "Learn more",
        href: "https://git.itsboshytime.com/ItsBr0dyy/kiln",
      },
    },
  ],
  soon: {
    lines: ["Kiln's", "Big Thing"],
    body: [
      "Kiln is built to make infrastructure easy for consumers.",
      "Host a full backend on our end and no worries for you.",
    ],
  },
  openSource: {
    title: "We're open source.",
    body: [
      "Kiln is officially open source and is accepting pull requests to make it better. You can contribute to any component in the monorepo.",
    ],
    link: {
      label: "Contribute",
      href: "https://github.com/kilndb/kiln",
    },
  },
  featuresTitle: "Features",
  features: [
    {
      title: "Databases",
      body: "You can host your own database that talks directly to your app.",
    },
    { title: "Stability", body: "Connect to your database with no delay." },
    {
      title: "Docker Hosting",
      body: "Deploy your Docker containers and run them right next to your database.",
    },
    {
      title: "CDN Hosting",
      body: "Serve your files and assets quickly, wherever your users are.",
    },
    {
      title: "All in One Place",
      body: "Databases, containers and CDN under one account, so you're not juggling providers.",
    },
    {
      title: "Simple Setup",
      body: "Spin up a database or container in a few clicks and get straight to building.",
    },
    {
      title: "Fair Pricing",
      body: "Straightforward pricing with no surprise bills.",
    },
    {
      title: "Room to Grow",
      body: "Start small and scale up without moving to a new provider.",
    },
    {
      title: "Your Data",
      body: "Your data stays yours, and you can take it with you whenever you want.",
    },
  ],
  compare: {
    title: "Why Kiln?",
    left: "Kiln",
    right: "Separate providers",
    rows: [
      [
        "Databases, Docker containers and CDN in one place",
        "A different provider for each",
      ],
      ["One account and one bill", "Multiple dashboards and invoices"],
      [
        "Containers that run right next to your database",
        "Extra network hops between services",
      ],
      [
        "Connect to your database with no delay",
        "Latency between your app and your data",
      ],
    ],
  },

  // FACT CHECK THESE BEFORE WE PUSH THESE TO THE WEBSITE
  metrics: {
    title: "How Kiln compares",
    intro: "What you get on each platform's entry plan, side by side.",
    columns: [
      { name: "Kiln", logo: null, showName: true },
      { name: "Supabase", logo: "supabase", showName: false },
      { name: "Railway", logo: "railway", showName: false },
      { name: "Render", logo: "render", showName: false },
    ],
    rows: [
      {
        label: "Database types",
        values: [
          "Postgres, Redis, MongoDB, SQLite",
          "Postgres",
          "Postgres, MySQL, MongoDB, Redis",
          "Postgres, Key Value (Redis-compatible)",
        ],
      },
      {
        label: "Run apps from a Git repo",
        values: [
          "Yes, from GitHub with Docker",
          "Edge Functions",
          "Yes, Dockerfiles and Git deploys",
          "Yes, Docker and Git deploys",
        ],
      },
      {
        label: "Files and storage",
        values: [
          "CDN included for images, video, audio, documents and fonts",
          "File storage, 1 GB free",
          "Volumes & object storage, billed per GB",
          "Static sites, disks from $0.25/GB",
        ],
      },
      {
        label: "Free allowance",
        values: [
          "5 databases, 3 apps, 1 GB of CDN",
          "2 projects, 500 MB database each, 1 GB of files",
          "$5 trial credit, then $1/mo free credit",
          "Free web service (750 hrs/mo), 1 GB Postgres for 30 days, 25 MB Key Value",
        ],
      },
      {
        label: "When idle",
        values: [
          "Nothing sleeps or expires on its own",
          "Free projects pause after a week of inactivity",
          "Paid services stay on",
          "Free web services sleep after 15 minutes, free Postgres expires after 30 days",
        ],
      },
      {
        label: "Pricing",
        values: [
          "Free completely until you pick your plan",
          "Free, then from $25/month",
          "Free tier, paid from $5/month plus usage",
          "Free tier, paid from $6/month per database or $7/month per service",
        ],
      },
    ],
    note: "Other platforms' details were checked in November 2026 against their public pricing and docs. Plans change, so check their sites before you decide. Kiln's numbers are for the standard plan.",
    sources: [
      { label: "Supabase pricing", href: "https://supabase.com/pricing" },
      { label: "Railway pricing", href: "https://railway.com/pricing" },
      { label: "Render free tier", href: "https://render.com/docs/free" },
    ],
  },
  cta: {
    title: "Ready to fire it up?",
    body: "Log in with GitHub to get started.",
  },
  footer: [
    {
      title: "Company",
      links: [
        { label: "About", href: "#about" },
        { label: "Features", href: "#features" },
      ],
    },
    {
      title: "Resources",
      links: [{ label: "Docs", href: "/docs" }],
    },
    {
      title: "Product",
      links: [
        { label: "Databases", href: "/product/databases" },
        { label: "Apps", href: "/product/apps" },
        { label: "CDN", href: "/product/cdn" },
        { label: "Migrations", href: "/product/migrations" },
        { label: "Streaming", href: "/product/streaming" },
        { label: "Realtime", href: "/product/realtime" },
      ],
    },
    {
      title: "Legal",
      links: [
        { label: "Terms", href: "/legal/terms" },
        { label: "Privacy", href: "/legal/privacy" },
        { label: "Acceptable use", href: "/legal/acceptable-use" },
        { label: "Copyright", href: "/legal/copyright" },
        { label: "Security", href: "/legal/security" },
      ],
    },
  ],
} as const;
