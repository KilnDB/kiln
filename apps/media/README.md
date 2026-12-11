# Kiln media server

Live video for Kiln. Streamers publish over WHIP, and viewers watch in the embeddable player.

Written in Go, with [Pion](https://github.com/pion/webrtc) doing the WebRTC.

## Run

    go run .              # or `bun run dev` from the repo root
    go test ./...         # a test publishes a stream against a pretend API

Settings come from the environment, or from a `.env` file in this folder (see `.env.example`).

## Streaming to it

Every account has one ingest. The stream key is an API key with the `user:ingests` scope, sent as the
Bearer token, so in OBS (30 or newer):

| OBS field                     | Value                             |
| ----------------------------- | --------------------------------- |
| Service                       | WHIP                              |
| Server                        | `https://media.kilndb.com/ingest` |
| Stream key (the bearer token) | your key                          |

If the same account connects again, the new stream takes over from the old one.

## Endpoints

| Endpoint              | What it does                                                 |
| --------------------- | ------------------------------------------------------------ |
| `POST /ingest`        | WHIP: an SDP offer in, the answer out. Needs the stream key. |
| `DELETE /ingest/{id}` | WHIP: ends the stream. Needs the stream key.                 |
| `GET /live/{account}` | Whether that account is live, and with which codecs. Public. |
| `GET /health`         | `{"ok":true}`                                                |

## Going live on a server

- Open the UDP port in `MEDIA_UDP_PORT` (4401) in the firewall, and forward it if the server is behind a router.
- Set `PUBLIC_IP` to the server's public address, and `PUBLIC_URL` to where `/ingest` is reached.
- The HTTP side can sit behind Cloudflare or a tunnel. The video itself goes straight to `PUBLIC_IP` over UDP,
  so it can't, and doesn't need to.

## Planned

- Letting viewers watch a live stream (WHEP), by account id
- The embeddable player
