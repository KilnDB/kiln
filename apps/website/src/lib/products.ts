import type { IconName } from "#lib/icons.ts";

export type Feature = { title: string; body: string; icon: IconName };
export type Step = { title: string; body: string };

export type Product = {
  slug: string;
  name: string;
  icon: IconName;
  badge?: string;
  tagline: string;
  intro: string;
  features: Feature[];
  steps: Step[];
  code?: { label: string; text: string };
  docs?: string;
};

export const products: Product[] = [
  {
    slug: "databases",
    name: "Databases",
    icon: "database",
    tagline: "A database of your own, ready in a few clicks",
    intro:
      "Pick a type, give it a name, and Kiln starts it for you. The connection details, a place to look at your data and charts of how it's doing are all in the dashboard.",
    docs: "/docs/guides/databases",
    features: [
      {
        icon: "layers",
        title: "Six kinds of database",
        body: "Postgres, MySQL, MongoDB, Redis, ClickHouse and SQLite, each running in its own container.",
      },
      {
        icon: "rocket",
        title: "Set up in a wizard",
        body: "Choose a type and a name and you're done. Nothing to install and nothing to configure first.",
      },
      {
        icon: "terminal",
        title: "Look inside from the browser",
        body: "Browse your data and run queries in the Studio, without installing a client.",
      },
      {
        icon: "key",
        title: "Keys for websites and apps",
        body: "A database key lets a website or app talk to one database and nothing else, and allowed origins decide which websites may.",
      },
      {
        icon: "gauge",
        title: "See how it's doing",
        body: "Charts of the last 7 days show how much your database is being used.",
      },
      {
        icon: "users",
        title: "Share it",
        body: "Invite other people to a database so they can work with it too.",
      },
    ],
    steps: [
      {
        title: "Create",
        body: "Open Databases, press Create Database, and pick a type and a name.",
      },
      {
        title: "Connect",
        body: "Copy the connection details from the database's page into your app.",
      },
      {
        title: "Keep an eye on it",
        body: "Use the Studio and the charts to see what's in it and how it's holding up.",
      },
    ],
  },
  {
    slug: "apps",
    name: "Apps",
    icon: "box",
    tagline: "Deploy from Git, right next to your data",
    intro:
      "Point Kiln at a repository with a Dockerfile and it builds and runs it. Your app sits on the same network as your databases, so the connection between them stays quick.",
    docs: "/docs/guides/apps",
    features: [
      {
        icon: "branch",
        title: "Deploy from GitHub or Codeberg",
        body: "Pick a repository and a branch. Pushes to GitHub deploy by themselves, and Codeberg works with a webhook.",
      },
      {
        icon: "box",
        title: "Anything with a Dockerfile",
        body: "If it builds as a container, it runs on Kiln, whatever language it's written in.",
      },
      {
        icon: "database",
        title: "Next to your database",
        body: "Apps and databases share a network, so there's no trip across the internet between them.",
      },
      {
        icon: "globe",
        title: "Your own domain",
        body: "Point a domain you own at your app and Kiln takes care of the certificate.",
      },
      {
        icon: "play",
        title: "Start, stop and restart",
        body: "Control an app from the dashboard, and see how it's doing in the charts.",
      },
      {
        icon: "gauge",
        title: "A free allowance",
        body: "Every account can run a few apps at no cost, and the Limits page shows how much you've used.",
      },
    ],
    steps: [
      {
        title: "Connect a repository",
        body: "Choose GitHub or Codeberg and pick the repository to deploy.",
      },
      {
        title: "Name it",
        body: "Give the app a name and choose the branch to build from.",
      },
      {
        title: "Deploy",
        body: "Kiln builds the image and starts it. Push again to deploy again.",
      },
    ],
  },
  {
    slug: "cdn",
    name: "CDN",
    icon: "image",
    tagline: "Upload once, serve it fast everywhere",
    intro:
      "Upload images, video, audio, documents, fonts and zip files and get a link you can use anywhere. Images are resized for you, and everything is served with the right headers.",
    docs: "/docs/guides/cdn",
    features: [
      {
        icon: "image",
        title: "Images made ready",
        body: "Each image is converted and resized into three sizes, so you can pick the one that fits.",
      },
      {
        icon: "layers",
        title: "More than pictures",
        body: "Video, audio, PDFs and text files, fonts and zip files all have a home too.",
      },
      {
        icon: "clock",
        title: "Fast to load",
        body: "Files are cached for a year, and video and audio can be skipped through without downloading it all.",
      },
      {
        icon: "key",
        title: "A key that only uploads",
        body: "Make an API key that can only use the CDN, and keep it out of the reach of everything else.",
      },
      {
        icon: "shield",
        title: "Served safely",
        body: "Files are sent with the type they really are, and can't run scripts on your domain.",
      },
      {
        icon: "gauge",
        title: "Clear limits",
        body: "Every kind of file has its own size limit, up to 100 MB for the biggest, and your plan sets how much you can store.",
      },
    ],
    steps: [
      {
        title: "Upload",
        body: "Drop a file in the dashboard or send it to the API with a key.",
      },
      {
        title: "Copy the link",
        body: "You get a permanent link for the file, and one for each size of an image.",
      },
      {
        title: "Use it anywhere",
        body: "Put it in a page, an app or a message. It keeps working.",
      },
    ],
    code: {
      label: "Upload with the API",
      text: `curl https://api.kilndb.com/images \\
  -H "Authorization: Bearer kiln_YOUR_KEY" \\
  -F file=@cat.png`,
    },
  },
  {
    slug: "migrations",
    name: "Migrations",
    icon: "migrate",
    tagline: "Bring your database over from Railway",
    intro:
      "Paste the public connection link of a database on Railway and Kiln copies it into a new database of your own. You see what's there before anything moves.",
    docs: "/docs/guides/databases",
    features: [
      {
        icon: "database",
        title: "Postgres, MySQL, MongoDB and Redis",
        body: "Databases of these four types can be moved, each one copied the way that type is meant to be.",
      },
      {
        icon: "lock",
        title: "The link is never kept",
        body: "Your connection link is used for the copy and isn't stored or written to any log.",
      },
      {
        icon: "info",
        title: "A look first",
        body: "Kiln checks the source and shows what it found before it starts, so there are no surprises.",
      },
      {
        icon: "gauge",
        title: "Progress you can watch",
        body: "See how far along the copy is, and cancel it whenever you like.",
      },
      {
        icon: "shield",
        title: "Clean if it fails",
        body: "If a copy doesn't finish, the half-made database is removed for you.",
      },
      {
        icon: "clock",
        title: "Room for real databases",
        body: "Copies of up to 5 GB are fine, and you can have a few running at once.",
      },
    ],
    steps: [
      {
        title: "Paste the link",
        body: "Open Databases, choose Migrate, and paste the connection link from Railway.",
      },
      {
        title: "Check what Kiln found",
        body: "Look over the source, its type and its size, and confirm.",
      },
      {
        title: "Switch over",
        body: "When it's done, point your app at the new database.",
      },
    ],
  },
  {
    slug: "streaming",
    name: "Streaming",
    icon: "radio",
    badge: "New",
    tagline: "Go live, and put the player anywhere",
    intro:
      "Stream from OBS to Kiln over WHIP and show it on any website with an embeddable player. It uses WebRTC, so the delay stays small.",
    features: [
      {
        icon: "radio",
        title: "WHIP, not RTMP",
        body: "OBS 30 and newer can send to Kiln directly over WebRTC, which keeps the delay lower than RTMP.",
      },
      {
        icon: "key",
        title: "A stream key that can only stream",
        body: "Your stream key is an API key with a single permission, so it can't touch your databases or files.",
      },
      {
        icon: "play",
        title: "A player to embed",
        body: "Paste an iframe into any page. The player shows when you're offline and starts by itself when you go live.",
      },
      {
        icon: "users",
        title: "One stream per account",
        body: "Every account has its own stream. Reconnect from a new place and it takes over from the old one.",
      },
      {
        icon: "zap",
        title: "Low delay",
        body: "Video isn't re-encoded on the way, so what viewers see is what you send.",
      },
      {
        icon: "gauge",
        title: "See who's watching",
        body: "The dashboard shows whether you're live, your codecs and how many people are watching.",
      },
    ],
    steps: [
      {
        title: "Create a stream key",
        body: "Open Streaming in the dashboard and create your key.",
      },
      {
        title: "Set up OBS",
        body: "Choose WHIP as the service, and paste in the server address and your key.",
      },
      {
        title: "Embed the player",
        body: "Copy the code from the dashboard and paste it into your site.",
      },
    ],
    code: {
      label: "Embed the player",
      text: `<iframe
  src="https://kilndb.com/embed/YOUR_ACCOUNT_ID"
  width="1280"
  height="720"
  allow="autoplay; fullscreen"
  allowfullscreen
  style="border:0;max-width:100%"
></iframe>`,
    },
  },
  {
    slug: "realtime",
    name: "Realtime",
    icon: "zap",
    badge: "New",
    tagline: "Live messages on every database",
    intro:
      "Every database has channels you can publish to and subscribe to, over a WebSocket or a plain event stream. Use them for scoreboards, overlays, chat and anything else that should update the moment something changes.",
    docs: "/docs/guides/databases",
    features: [
      {
        icon: "message",
        title: "Channels on every database",
        body: "Publish to a channel and everyone listening gets it straight away, whichever type of database you have.",
      },
      {
        icon: "zap",
        title: "WebSocket or event stream",
        body: "Use a WebSocket for two-way traffic, or an event stream for pages that only listen. They hear each other.",
      },
      {
        icon: "disk",
        title: "State that sticks",
        body: "Save the latest message on a channel, and a new visitor gets it the moment they connect.",
      },
      {
        icon: "terminal",
        title: "Queries on the same connection",
        body: "Run queries over the socket without opening a second connection.",
      },
      {
        icon: "key",
        title: "Safe for browsers",
        body: "Websites use a database key that works on one database, and only from the websites you allow.",
      },
      {
        icon: "gauge",
        title: "Sensible limits",
        body: "Messages, channels and connections are capped per database so one busy page can't crowd out the rest.",
      },
    ],
    steps: [
      {
        title: "Make a database key",
        body: "Create a key for the database and allow your website's address.",
      },
      {
        title: "Connect",
        body: "Open a WebSocket or an event stream and pick your channels.",
      },
      {
        title: "Publish",
        body: "Send a message to a channel and watch it arrive everywhere.",
      },
    ],
    code: {
      label: "Listen from a web page",
      text: `const events = new EventSource(
  "https://api.kilndb.com/db/YOUR_DB_ID/events?channels=chat&replay=1&key=kilndb_YOUR_KEY"
);

events.addEventListener("message", (e) => {
  const message = JSON.parse(e.data);
  console.log(message.channel, message.data);
});`,
    },
  },
];

export const productBySlug = (slug: string) =>
  products.find((p) => p.slug === slug);
