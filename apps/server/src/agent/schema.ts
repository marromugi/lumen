import { sql } from "drizzle-orm";
import { check, index, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** Every kind of record. What only one kind has is in `body`. */
export const records = sqliteTable(
  "records",
  {
    id: text("id").primaryKey(),
    kind: text("kind", { enum: ["event"] }).notNull(),
    at: text("at"),
    until: text("until"),
    status: text("status", { enum: ["open", "cancelled"] }).notNull(),
    createdAt: text("created_at").notNull(),
    body: text("body", { mode: "json" }).$type<unknown>().notNull(),
  },
  (t) => [
    check("records_body_is_json", sql`json_valid(${t.body})`),
    index("records_kind_at").on(t.kind, t.at),
  ],
);

export const reminders = sqliteTable(
  "reminders",
  {
    id: text("id").primaryKey(),
    recordId: text("record_id")
      .notNull()
      .references(() => records.id),
    dueAt: text("due_at").notNull(),
    firedAt: text("fired_at"),
  },
  (t) => [
    index("reminders_fired_due").on(t.firedAt, t.dueAt),
    index("reminders_record").on(t.recordId),
  ],
);
