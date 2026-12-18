import { MEDIA } from "./media.ts";

export type PlayerState = "connecting" | "live" | "offline";

export function watchStream(
  id: string,
  onState: (state: PlayerState) => void,
  onStream: (stream: MediaStream | null) => void,
): { stop: () => void } {
  const account = encodeURIComponent(id);

  let stopped = false;
  let pc: RTCPeerConnection | null = null;
  let resource: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;

  const wait = (ms: number, then: () => void) => {
    clearTimeout(timer);
    timer = setTimeout(then, ms);
  };

  function hangUp() {
    const leaving = resource;
    const old = pc;
    resource = null;
    pc = null;

    old?.close();
    onStream(null);
    if (leaving)
      void fetch(leaving, { method: "DELETE", keepalive: true }).catch(
        () => {},
      );
  }

  async function isLive() {
    try {
      const res = await fetch(`${MEDIA}/live/${account}`, {
        cache: "no-store",
      });
      return !!(await res.json()).live;
    } catch {
      return false;
    }
  }

  function poll() {
    wait(3000, async () => {
      if (stopped) return;
      if (await isLive()) void connect();
      else poll();
    });
  }

  function retry() {
    if (stopped) return;
    failures++;
    onState("connecting");
    wait(Math.min(500 * 2 ** failures, 8000), () => void connect());
  }

  async function connect() {
    if (stopped) return;
    onState("connecting");

    const connection = new RTCPeerConnection();
    pc = connection;
    connection.addTransceiver("video", { direction: "recvonly" });
    connection.addTransceiver("audio", { direction: "recvonly" });

    const stream = new MediaStream();
    connection.ontrack = (e) => {
      stream.addTrack(e.track);
      try {
        (
          e.receiver as RTCRtpReceiver & { jitterBufferTarget?: number | null }
        ).jitterBufferTarget = 50;
      } catch {}
      onStream(stream);
    };

    connection.onconnectionstatechange = () => {
      if (pc !== connection || stopped) return;
      const state = connection.connectionState;

      if (state === "connected") {
        failures = 0;
        onState("live");
      } else if (state === "failed" || state === "closed") {
        hangUp();
        retry();
      } else if (state === "disconnected") {
        wait(4000, () => {
          if (pc === connection && connection.connectionState !== "connected") {
            hangUp();
            retry();
          }
        });
      }
    };

    try {
      await connection.setLocalDescription(await connection.createOffer());
      await gathered(connection, 1000);

      const res = await fetch(`${MEDIA}/watch/${account}`, {
        method: "POST",
        headers: { "Content-Type": "application/sdp" },
        body: connection.localDescription?.sdp,
      });

      if (stopped || pc !== connection) return;

      /* not live: wait for it */
      if (res.status === 404) {
        hangUp();
        onState("offline");
        poll();
        return;
      }
      if (!res.ok) throw new Error(`watch answered ${res.status}`);

      resource = res.headers.get("Location");
      await connection.setRemoteDescription({
        type: "answer",
        sdp: await res.text(),
      });
    } catch {
      if (pc === connection) {
        hangUp();
        retry();
      }
    }
  }

  void connect();

  return {
    stop() {
      stopped = true;
      clearTimeout(timer);
      hangUp();
    },
  };
}

function gathered(connection: RTCPeerConnection, max: number) {
  return new Promise<void>((done) => {
    if (connection.iceGatheringState === "complete") return done();

    const finish = () => {
      clearTimeout(limit);
      connection.removeEventListener("icegatheringstatechange", check);
      done();
    };
    const check = () => connection.iceGatheringState === "complete" && finish();
    const limit = setTimeout(finish, max);
    connection.addEventListener("icegatheringstatechange", check);
  });
}
