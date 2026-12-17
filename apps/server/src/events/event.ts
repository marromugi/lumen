import { z } from "@hono/zod-openapi";

const EARLIEST = "2000-01-01";
const LATEST = "2100-01-01";

/** Instants are kept as `toISOString` writes them, so that comparing text compares time. */
const Instant = z.iso
  .datetime({ offset: true })
  .refine((s) => inRange(s), `must be from ${EARLIEST} up to ${LATEST}`)
  .openapi({ example: "2026-12-08T15:00:00+09:00" });

const Day = z.iso
  .date()
  .refine((s) => inRange(s), `must be from ${EARLIEST} up to ${LATEST}`)
  .openapi({ example: "2026-12-08" });

function inRange(s: string) {
  const t = Date.parse(s);
  return t >= Date.parse(EARLIEST) && t < Date.parse(LATEST);
}

const Timed = z
  .object({ type: z.literal("timed"), start: Instant, end: Instant.optional() })
  .openapi("Timed");

const AllDay = z
  .object({
    type: z.literal("allDay"),
    date: Day,
    lastDate: Day.optional().openapi({ description: "The last day, itself included" }),
  })
  .openapi("AllDay");

const When = z.discriminatedUnion("type", [Timed, AllDay]).refine((w) => endsAfterItStarts(w), {
  message: "must not end before it starts",
});

function endsAfterItStarts(w: z.infer<typeof Timed> | z.infer<typeof AllDay>) {
  if (w.type === "timed") return w.end === undefined || Date.parse(w.end) > Date.parse(w.start);
  return w.lastDate === undefined || w.lastDate >= w.date;
}

const Before = z
  .object({ type: z.literal("before"), minutes: z.int().min(0).max(525_600) })
  .openapi("Before");

const DayBefore = z
  .object({
    type: z.literal("dayBefore"),
    days: z.int().min(0).max(365),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  })
  .openapi("DayBefore");

export const Reminder = z.discriminatedUnion("type", [Before, DayBefore]);

export const EventInput = z
  .object({
    title: z.string().trim().min(1).max(200),
    when: When,
    place: z.string().max(200).optional(),
    note: z.string().max(5000).optional(),
    reminders: z.array(Reminder).max(10),
  })
  .openapi("EventInput");

export const Event = EventInput.extend({ id: z.uuid() }).openapi("Event");

export const EventQuery = z
  .object({ from: Instant, to: Instant })
  .refine((q) => Date.parse(q.from) < Date.parse(q.to), { message: "from must be before to" });

export const Notification = z
  .object({
    id: z.uuid(),
    eventId: z.uuid(),
    title: z.string(),
    dueAt: Instant,
    firedAt: Instant,
  })
  .openapi("Notification");

export type Reminder = z.infer<typeof Reminder>;
export type When = z.infer<typeof When>;
export type EventInput = z.infer<typeof EventInput>;
export type Event = z.infer<typeof Event>;
export type EventQuery = z.infer<typeof EventQuery>;
export type Notification = z.infer<typeof Notification>;

/** The schedule as its callers see it. `undefined` is an event that isn't there. */
export interface Events {
  create(input: EventInput): Promise<Event>;
  list(query: EventQuery): Promise<Event[]>;
  get(id: string): Promise<Event | undefined>;
  replace(id: string, input: EventInput): Promise<Event | undefined>;
  cancel(id: string): Promise<Event | undefined>;
  notifications(): Promise<Notification[]>;
}
