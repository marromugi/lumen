import type { Reminder, When } from "./event.ts";

/** Days are days in Japan, which has no daylight saving time. */
const HOME_OFFSET = "+09:00";
const HOME_OFFSET_MS = 9 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** `until` is when it is over; a timed event without an end has none. */
export type Span = { at: Date; until: Date | undefined };

export function spanOf(when: When): Span {
  if (when.type === "timed") {
    return {
      at: new Date(when.start),
      until: when.end === undefined ? undefined : new Date(when.end),
    };
  }
  const lastDay = startOfDay(when.lastDate ?? when.date);
  return { at: startOfDay(when.date), until: new Date(lastDay.getTime() + DAY_MS) };
}

export function whenOf(span: Span, allDay: boolean): When {
  if (!allDay) {
    const start = span.at.toISOString();
    return span.until === undefined
      ? { type: "timed", start }
      : { type: "timed", start, end: span.until.toISOString() };
  }
  if (span.until === undefined) throw new Error("an all-day event is stored with its end");
  const date = dayOf(span.at);
  const lastDate = dayOf(new Date(span.until.getTime() - DAY_MS));
  return lastDate === date ? { type: "allDay", date } : { type: "allDay", date, lastDate };
}

export function dueAt(reminder: Reminder, at: Date): Date {
  switch (reminder.type) {
    case "before":
      return new Date(at.getTime() - reminder.minutes * MINUTE_MS);
    case "dayBefore": {
      const day = dayOf(new Date(at.getTime() - reminder.days * DAY_MS));
      return new Date(`${day}T${reminder.time}:00${HOME_OFFSET}`);
    }
    default:
      return reminder satisfies never;
  }
}

function startOfDay(day: string): Date {
  return new Date(`${day}T00:00:00${HOME_OFFSET}`);
}

function dayOf(instant: Date): string {
  return new Date(instant.getTime() + HOME_OFFSET_MS).toISOString().slice(0, 10);
}
