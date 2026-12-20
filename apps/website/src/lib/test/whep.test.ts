/// <reference types="bun" />
import { afterEach, beforeEach, expect, jest, test } from "bun:test";
import { watchStream } from "#lib/whep.ts";

let calls: string[] = [];
let liveAnswers: boolean[] = [];
let watchAnswers: number[] = [];
let closed = 0;

class FakeConnection {
  connectionState = "new";
  iceGatheringState = "complete";
  localDescription = { sdp: "offer-sdp" };
  onconnectionstatechange: (() => void) | null = null;
  ontrack: ((e: unknown) => void) | null = null;
  addTransceiver() {}
  async createOffer() {
    return { type: "offer", sdp: "offer-sdp" };
  }
  async setLocalDescription() {}
  async setRemoteDescription() {
    queueMicrotask(() => {
      this.connectionState = "connected";
      this.onconnectionstatechange?.();
    });
  }
  addEventListener() {}
  removeEventListener() {}
  close() {
    closed++;
    this.connectionState = "closed";
  }
}

const original = {
  pc: globalThis.RTCPeerConnection,
  stream: globalThis.MediaStream,
  fetch: globalThis.fetch,
};

beforeEach(() => {
  calls = [];
  closed = 0;
  jest.useFakeTimers();

  (globalThis as any).RTCPeerConnection = FakeConnection;
  (globalThis as any).MediaStream = class {
    addTrack() {}
  };
  (globalThis as any).fetch = async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    calls.push(`${method} ${url}`);

    if (url.includes("/live/"))
      return Response.json({ live: liveAnswers.shift() ?? true });

    if (method === "POST") {
      const status = watchAnswers.shift() ?? 201;
      return status === 201
        ? new Response("answer-sdp", {
            status,
            headers: { Location: "http://media.test/watch/42/abc" },
          })
        : new Response("{}", { status });
    }
    return new Response(null, { status: 200 });
  };
});

afterEach(() => {
  jest.useRealTimers();
  Object.assign(globalThis, {
    RTCPeerConnection: original.pc,
    MediaStream: original.stream,
    fetch: original.fetch,
  });
});

const settle = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

test("waits while offline, connects when live, and says goodbye", async () => {
  liveAnswers = [false, false, true];
  watchAnswers = [404, 201];

  const states: string[] = [];
  const watching = watchStream(
    "42",
    (s) => states.push(s),
    () => {},
  );

  await settle();
  expect(states).toEqual(["connecting", "offline"]);

  for (let i = 0; i < 3; i++) {
    jest.advanceTimersByTime(3000);/
    await settle();
  }

  expect(states.at(-1)).toBe("live");

  watching.stop();
  await settle();
  expect(calls).toContain("DELETE http://media.test/watch/42/abc");
  expect(closed).toBeGreaterThanOrEqual(2);
});

test("tries again after a failure", async () => {
  watchAnswers = [503, 201];

  const states: string[] = [];
  const watching = watchStream(
    "42",
    (s) => states.push(s),
    () => {},
  );

  await settle();
  expect(states).toEqual(["connecting", "connecting"]);

  jest.advanceTimersByTime(1000);
  await settle();

  expect(states.at(-1)).toBe("live");
  watching.stop();
});
