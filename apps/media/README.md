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

| Endpoint                            | What it does                                                             |
| ----------------------------------- | ------------------------------------------------------------------------ |
| `POST /ingest`                      | WHIP: an SDP offer in, the answer out. Needs the stream key.             |
| `DELETE /ingest/{session}`          | WHIP: ends the stream. Needs the stream key.                             |
| `POST /watch/{account}`             | WHEP: a viewer's SDP offer in, the answer out. No key, anyone can watch. |
| `DELETE /watch/{account}/{session}` | WHEP: a viewer leaves.                                                   |
| `GET /live/{account}`               | Whether that account is live, its codecs and how many are watching.      |
| `GET /health`                       | `{"ok":true}`                                                            |

Viewers and publishers use the account's own id, never the stream key.

## Watching

Send a `recvonly` WebRTC offer to `POST /watch/{account}` as `application/sdp`. The `201` answer is the SDP,
and its `Location` header is where to `DELETE` when leaving. A stream that isn't live answers `404`.

The video isn't re-encoded, so every viewer gets exactly what the streamer sent. That keeps the delay low,
but the server uploads the stream once per viewer: a 6 Mbps stream with 100 viewers is 600 Mbps out.
For browsers, H.264 (Baseline or Main) or VP8 from the streamer works most widely.

## Going live on a server

- Open the UDP port in `MEDIA_UDP_PORT` (4401) in the firewall, and forward it if the server is behind a router.
- Set `PUBLIC_IP` to the server's public address, and `PUBLIC_URL` to where `/ingest` is reached.
- The HTTP side can sit behind Cloudflare or a tunnel. The video itself goes straight to `PUBLIC_IP` over UDP,
  so it can't, and doesn't need to.

## The player

The website has an embeddable player at `/embed/{account}`, which watches over WHEP:

```html
<iframe
  src="https://kilndb.com/embed/ACCOUNT_ID"
  width="1280"
  height="720"
  allow="autoplay; fullscreen"
  allowfullscreen
  style="border:0;max-width:100%"
></iframe>
```

Add `?autoplay=0`, `?muted=0` or `?controls=0` to the address to turn those off. It shows "Offline" while the account
isn't streaming and starts by itself when it does.
