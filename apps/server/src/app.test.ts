import { expect, test, vi } from "vitest";
import { createApp } from "./app.ts";
import { noEvents } from "./events/no-events.ts";

test("GET /health answers ok", async () => {
  const res = await createApp(noEvents).request("/health");
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ status: "ok" });
});

const dentist = {
  title: "歯医者",
  when: { type: "timed", start: "2090-12-08T15:00:00+09:00" },
  reminders: [],
};

test.each([
  ["no title", { ...dentist, title: " " }],
  ["a day that doesn't exist", { ...dentist, when: { type: "allDay", date: "2091-02-29" } }],
  [
    "a time without an offset",
    { ...dentist, when: { type: "timed", start: "2090-12-08T15:00:00" } },
  ],
  [
    "an end at the start",
    { ...dentist, when: { type: "timed", start: dentist.when.start, end: dentist.when.start } },
  ],
  [
    "a last day before the first",
    { ...dentist, when: { type: "allDay", date: "2090-12-08", lastDate: "2090-12-07" } },
  ],
  ["a year past 2099", { ...dentist, when: { type: "allDay", date: "2100-01-01" } }],
])("%s is refused", async (_, body) => {
  const res = await createApp(noEvents).request("/events", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
  expect(res.status).toBe(400);
  expect(await res.json()).toMatchObject({ error: "invalid" });
});

test("a list whose end is not after its start is refused", async () => {
  const at = "2090-01-02T00:00:00Z";
  const res = await createApp(noEvents).request(`/events?from=${at}&to=${at}`);
  expect(res.status).toBe(400);
});

test.each([
  ["broken JSON", "application/json", "{bad"],
  ["another content type", "text/plain", "hello"],
])("%s is refused as the document says", async (_, type, body) => {
  const res = await createApp(noEvents).request("/events", {
    method: "POST",
    body,
    headers: { "content-type": type },
  });
  expect(res.status).toBe(400);
  expect(await res.json()).toMatchObject({ error: "invalid" });
});

test("a failure inside is logged, and its message is not sent", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const failure = new Error("from inside");
  const events = { ...noEvents, notifications: () => Promise.reject(failure) };
  const res = await createApp(events).request("/notifications");
  expect(res.status).toBe(500);
  expect(await res.text()).toBe("Internal Server Error");
  expect(log).toHaveBeenCalledWith(failure);
  log.mockRestore();
});
