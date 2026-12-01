import { and, asc, desc, eq, gt, gte, isNotNull, isNull, lt, lte, min, or } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { z } from "zod";
import { Reminder } from "../events/event.ts";
import type { Event, EventInput, EventQuery, Notification } from "../events/event.ts";
import { dueAt, spanOf, whenOf } from "../events/time.ts";
import { records, reminders } from "./schema.ts";

type Db = Pick<DrizzleSqliteDODatabase, "select" | "insert" | "update" | "delete">;

const Body = z.object({
  title: z.string(),
  allDay: z.boolean(),
  place: z.string().optional(),
  note: z.string().optional(),
  reminders: z.array(Reminder),
});

const NOTIFICATIONS = 100;

/** Events and their reminders. An event and its reminders are always written together. */
export class EventStore {
  readonly #db: DrizzleSqliteDODatabase;

  constructor(db: DrizzleSqliteDODatabase) {
    this.#db = db;
  }

  create(input: EventInput, now: Date): Event {
    const id = crypto.randomUUID();
    return this.#db.transaction((tx) => {
      tx.insert(records)
        .values({
          id,
          kind: "event",
          status: "open",
          createdAt: now.toISOString(),
          ...columns(input),
        })
        .run();
      remind(tx, id, input, now);
      return found(tx, id);
    });
  }

  get(id: string): Event | undefined {
    return find(this.#db, id);
  }

  list(query: EventQuery): Event[] {
    const from = new Date(query.from).toISOString();
    const to = new Date(query.to).toISOString();
    return this.#db
      .select()
      .from(records)
      .where(
        and(isOpenEvent, lt(records.at, to), or(gte(records.at, from), gt(records.until, from))),
      )
      .orderBy(asc(records.at), asc(records.createdAt))
      .all()
      .map(toEvent);
  }

  replace(id: string, input: EventInput, now: Date): Event | undefined {
    return this.#db.transaction((tx) => {
      if (find(tx, id) === undefined) return undefined;
      fire(tx, now);
      tx.update(records).set(columns(input)).where(eq(records.id, id)).run();
      forget(tx, id);
      remind(tx, id, input, now);
      return found(tx, id);
    });
  }

  cancel(id: string, now: Date): Event | undefined {
    return this.#db.transaction((tx) => {
      const event = find(tx, id);
      if (event === undefined) return undefined;
      fire(tx, now);
      tx.update(records).set({ status: "cancelled" }).where(eq(records.id, id)).run();
      forget(tx, id);
      return event;
    });
  }

  nextDue(): Date | undefined {
    const row = this.#db
      .select({ dueAt: min(reminders.dueAt) })
      .from(reminders)
      .where(isNull(reminders.firedAt))
      .get();
    return row?.dueAt == null ? undefined : new Date(row.dueAt);
  }

  fireDue(now: Date): void {
    fire(this.#db, now);
  }

  notifications(): Notification[] {
    return this.#db
      .select({ reminder: reminders, body: records.body })
      .from(reminders)
      .innerJoin(records, eq(records.id, reminders.recordId))
      .where(isNotNull(reminders.firedAt))
      .orderBy(desc(reminders.firedAt), desc(reminders.dueAt))
      .limit(NOTIFICATIONS)
      .all()
      .map(({ reminder, body }) => {
        if (reminder.firedAt === null) throw new Error("only fired reminders were asked for");
        return {
          id: reminder.id,
          eventId: reminder.recordId,
          title: Body.parse(body).title,
          dueAt: reminder.dueAt,
          firedAt: reminder.firedAt,
        };
      });
  }
}

const isOpenEvent = and(eq(records.kind, "event"), eq(records.status, "open"));

function find(db: Db, id: string): Event | undefined {
  const row = db
    .select()
    .from(records)
    .where(and(isOpenEvent, eq(records.id, id)))
    .get();
  return row === undefined ? undefined : toEvent(row);
}

function found(db: Db, id: string): Event {
  const event = find(db, id);
  if (event === undefined) throw new Error("the event was written in this transaction");
  return event;
}

function columns(input: EventInput) {
  const { title, when, place, note } = input;
  const { at, until } = spanOf(when);
  const body: z.infer<typeof Body> = {
    title,
    allDay: when.type === "allDay",
    place,
    note,
    reminders: input.reminders,
  };
  return { at: at.toISOString(), until: until?.toISOString() ?? null, body };
}

function toEvent(row: typeof records.$inferSelect): Event {
  if (row.at === null) throw new Error("an event is stored with its start");
  const { allDay, ...rest } = Body.parse(row.body);
  const span = {
    at: new Date(row.at),
    until: row.until === null ? undefined : new Date(row.until),
  };
  return { id: row.id, ...rest, when: whenOf(span, allDay) };
}

/** A reminder whose time has passed is not kept. */
function remind(db: Db, recordId: string, input: EventInput, now: Date) {
  const { at } = spanOf(input.when);
  const times = new Set(input.reminders.map((r) => dueAt(r, at).getTime()));
  for (const time of times) {
    if (time <= now.getTime()) continue;
    const dueAtText = new Date(time).toISOString();
    db.insert(reminders).values({ id: crypto.randomUUID(), recordId, dueAt: dueAtText }).run();
  }
}

/** Run after `fire`: what has come due fires even if its wake has not run yet. */
function forget(db: Db, recordId: string) {
  db.delete(reminders)
    .where(and(eq(reminders.recordId, recordId), isNull(reminders.firedAt)))
    .run();
}

function fire(db: Db, now: Date) {
  db.update(reminders)
    .set({ firedAt: now.toISOString() })
    .where(and(isNull(reminders.firedAt), lte(reminders.dueAt, now.toISOString())))
    .run();
}
