import { expect, test } from "vitest";
import { dueAt, spanOf, whenOf } from "./time.ts";

const start = new Date("2026-12-08T00:30:00+09:00");

test("a reminder before the start counts back from it", () => {
  expect(dueAt({ type: "before", minutes: 60 }, start)).toEqual(new Date("2026-12-07T14:30:00Z"));
});

test("a reminder some days before is at that time on that day in Japan", () => {
  expect(dueAt({ type: "dayBefore", days: 1, time: "20:00" }, start)).toEqual(
    new Date("2026-12-07T11:00:00Z"),
  );
  expect(dueAt({ type: "dayBefore", days: 0, time: "00:10" }, start)).toEqual(
    new Date("2026-12-07T15:10:00Z"),
  );
});

test("an all-day event runs from midnight to midnight in Japan", () => {
  expect(spanOf({ type: "allDay", date: "2026-12-14", lastDate: "2026-12-16" })).toEqual({
    at: new Date("2026-12-13T15:00:00Z"),
    until: new Date("2026-12-16T15:00:00Z"),
  });
});

test.each([
  { type: "allDay", date: "2026-12-31" },
  { type: "allDay", date: "2026-12-31", lastDate: "2027-01-02" },
  { type: "timed", start: "2026-12-08T06:00:00.000Z" },
  { type: "timed", start: "2026-12-08T06:00:00.000Z", end: "2026-12-08T07:00:00.000Z" },
] as const)("%o comes back as it went in", (when) => {
  expect(whenOf(spanOf(when), when.type === "allDay")).toEqual(when);
});
