# Kiln media server

Live video for Kiln. Streamers publish over WHIP, and viewers watch in the embeddable player.

Written in Go, with [Pion](https://github.com/pion/webrtc) for WebRTC.

## Run

    go run .              # or `bun run dev` from the repo root

Settings come from the environment, or from a `.env` file in this folder (see `.env.example`).

| Setting | Default | What it does                   |
| ------- | ------- | ------------------------------ |
| `PORT`  | `4400`  | The port the server listens on |

## Planned

- WHIP ingest, one per account, authorized with an API key that has the `user:ingests` scope
- The embeddable player
-
