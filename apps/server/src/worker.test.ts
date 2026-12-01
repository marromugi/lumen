import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { unstable_startWorker as startWorker } from "wrangler";

const config = fileURLToPath(new URL("../wrangler.jsonc", import.meta.url));

let storage: string;
let worker: Awaited<ReturnType<typeof startWorker>>;

async function start() {
  worker = await startWorker({
    config,
    dev: {
      server: { hostname: "127.0.0.1", port: 0 },
      inspector: false,
      persist: storage,
      watch: false,
      logLevel: "error",
    },
  });
  await worker.ready;
}

beforeEach(async () => {
  storage = mkdtempSync(join(tmpdir(), "lumen-"));
  await start();
}, 30_000);

afterEach(async () => {
  await worker.dispose();
  rmSync(storage, { recursive: true });
});

async function call(method: string, path: string, body?: unknown) {
  const res = await worker.fetch(`http://lumen.test${path}`, {
    method,
    ...(body !== undefined && {
      body: JSON.stringify(body),
      headers: { "content-type": "application/json" },
    }),
  });
  return { status: res.status, data: JSON.parse(await res.text()) };
}

const dentist = {
  title: "歯医者",
  when: { type: "timed", start: "2090-12-08T15:00:00+09:00" },
  place: "駅前",
  reminders: [{ type: "before", minutes: 60 }],
};
const kept = { ...dentist, when: { type: "timed", start: "2090-12-08T06:00:00.000Z" } };

const inSeconds = (s: number) => new Date(Date.now() + s * 1000).toISOString();
/** An event whose reminder comes due in `s` seconds. */
const dueIn = (s: number, title: string) => ({
  title,
  when: { type: "timed", start: inSeconds(s + 60) },
  reminders: [{ type: "before", minutes: 1 }],
});
const fired = async () => {
  const { data } = await call("GET", "/notifications");
  return data.map((n: { title: string }) => n.title);
};
const list = async (from: string, to: string) => {
  const query = new URLSearchParams({ from, to });
  const { data } = await call("GET", `/events?${query.toString()}`);
  return data.map((e: { title: string }) => e.title);
};

test("an event is kept, read, replaced and cancelled", async () => {
  const created = await call("POST", "/events", dentist);
  expect(created).toEqual({ status: 201, data: { id: created.data.id, ...kept } });
  const path = `/events/${created.data.id}`;
  expect(await call("GET", path)).toEqual({ status: 200, data: created.data });

  const trip = {
    title: "出張",
    when: { type: "allDay", date: "2090-12-14", lastDate: "2090-12-16" },
    reminders: [],
  };
  expect(await call("PUT", path, trip)).toEqual({
    status: 200,
    data: { id: created.data.id, ...trip },
  });

  expect((await call("DELETE", path)).status).toBe(200);
  expect((await call("GET", path)).status).toBe(404);
  expect((await call("PUT", path, trip)).status).toBe(404);
  expect((await call("DELETE", path)).status).toBe(404);
  expect(await list("2090-12-01T00:00:00Z", "2091-01-01T00:00:00Z")).toEqual([]);
}, 20_000);

test("a list holds what overlaps it, in order", async () => {
  const timed = (title: string, from: string, end?: string) =>
    call("POST", "/events", { title, when: { type: "timed", start: from, end }, reminders: [] });
  await timed("at the end", "2090-01-03T00:00:00Z");
  await timed("at the start", "2090-01-02T00:00:00Z");
  await timed("over by the start", "2090-01-01T00:00:00Z", "2090-01-02T00:00:00Z");
  await timed("still going", "2090-01-01T00:00:00Z", "2090-01-02T00:00:01Z");
  await timed("without an end", "2090-01-01T23:59:59Z");
  await call("POST", "/events", {
    title: "all day",
    when: { type: "allDay", date: "2090-01-02" },
    reminders: [],
  });
  expect(await list("2090-01-02T09:00:00+09:00", "2090-01-03T09:00:00+09:00")).toEqual([
    "still going",
    "all day",
    "at the start",
  ]);
}, 20_000);

test("a reminder fires when it is due, and a moved or cancelled event's does not", async () => {
  await call("POST", "/events", dueIn(2, "fires"));
  const moved = await call("POST", "/events", dueIn(2, "moved"));
  await call("PUT", `/events/${moved.data.id}`, dueIn(3600, "moved"));
  const cancelled = await call("POST", "/events", dueIn(2, "cancelled"));
  await call("DELETE", `/events/${cancelled.data.id}`);
  expect(await fired()).toEqual([]);
  await vi.waitFor(async () => expect(await fired()).toEqual(["fires"]), 8000);
  // Past when the other two would have fired.
  await new Promise((done) => setTimeout(done, 2000));
  expect(await fired()).toEqual(["fires"]);
  const { data } = await call("GET", "/notifications");
  expect(Date.parse(data[0].firedAt)).toBeGreaterThanOrEqual(Date.parse(data[0].dueAt));
}, 20_000);

test("an earlier reminder added later fires first, and the later one still fires", async () => {
  await call("POST", "/events", dueIn(5, "later"));
  await call("POST", "/events", dueIn(2, "sooner"));
  await vi.waitFor(async () => expect(await fired()).toEqual(["sooner"]), 4500);
  await vi.waitFor(async () => expect(await fired()).toEqual(["later", "sooner"]), 8000);
}, 20_000);

test("a later reminder added after an earlier one fires too, and neither fires twice", async () => {
  await call("POST", "/events", dueIn(2, "sooner"));
  await call("POST", "/events", dueIn(5, "later"));
  await vi.waitFor(async () => expect(await fired()).toEqual(["sooner"]), 4500);
  const first = (await call("GET", "/notifications")).data[0];
  await vi.waitFor(async () => expect(await fired()).toEqual(["later", "sooner"]), 8000);
  expect((await call("GET", "/notifications")).data[1]).toEqual(first);
}, 20_000);

test("a reminder an event gets when it is replaced fires", async () => {
  const created = await call("POST", "/events", { ...dentist, reminders: [] });
  await call("PUT", `/events/${created.data.id}`, dueIn(2, "replaced"));
  await vi.waitFor(async () => expect(await fired()).toEqual(["replaced"]), 8000);
}, 20_000);

test.each([
  ["editing", "PUT"],
  ["cancelling", "DELETE"],
])(
  "%s an event between a reminder's due time and its wake keeps the reminder",
  async (_, method) => {
    const due = Math.ceil(Date.now() / 1000) * 1000 + 2050;
    const event = {
      ...dueIn(0, "due"),
      when: { type: "timed", start: new Date(due + 60_000).toISOString() },
    };
    const created = await call("POST", "/events", event);
    await new Promise((done) => setTimeout(done, due + 200 - Date.now()));
    const body = method === "PUT" ? { ...event, note: "after" } : undefined;
    expect((await call(method, `/events/${created.data.id}`, body)).status).toBe(200);
    await vi.waitFor(async () => expect(await fired()).toEqual(["due"]), 4000);
  },
  20_000,
);

test("a reminder already past is not kept", async () => {
  await call("POST", "/events", dueIn(-10, "past"));
  await call("POST", "/events", dueIn(1, "next"));
  await vi.waitFor(async () => expect(await fired()).toEqual(["next"]), 8000);
}, 20_000);

test("a reminder that came due while the server was down fires after it starts", async () => {
  const created = await call("POST", "/events", dueIn(2, "while down"));
  await worker.dispose();
  await new Promise((done) => setTimeout(done, 3000));
  await start();
  await vi.waitFor(async () => expect(await fired()).toEqual(["while down"]), 8000);
  expect((await call("GET", `/events/${created.data.id}`)).data).toEqual(created.data);
}, 40_000);
