import { Agent } from "agents";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { migrate } from "drizzle-orm/durable-sqlite/migrator";
import migrations from "../../drizzle/migrations.js";
import type { EventInput, EventQuery } from "../events/event.ts";
import { EventStore } from "./event-store.ts";

/** The one agent, which holds everything lumen keeps. */
export class Lumen extends Agent {
  readonly #events: EventStore;

  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    const db = drizzle(ctx.storage);
    this.#events = new EventStore(db);
    void ctx.blockConcurrencyWhile(async () => migrate(db, migrations));
  }

  /** A wake that keeps failing is deleted; this one comes back. */
  override async onStart() {
    await this.schedule("*/5 * * * *", "wake", undefined, { idempotent: true });
  }

  async createEvent(input: EventInput) {
    const event = this.#events.create(input, new Date());
    await this.#wakeForNext();
    return event;
  }

  async replaceEvent(id: string, input: EventInput) {
    const event = this.#events.replace(id, input, new Date());
    await this.#wakeForNext();
    return event;
  }

  cancelEvent(id: string) {
    return this.#events.cancel(id, new Date());
  }

  getEvent(id: string) {
    return this.#events.get(id);
  }

  listEvents(query: EventQuery) {
    return this.#events.list(query);
  }

  listNotifications() {
    return this.#events.notifications();
  }

  async wake() {
    this.#events.fireDue(new Date());
    await this.#wakeForNext();
  }

  /**
   * Wakes are never cancelled: one that finds nothing due does nothing, while cancelling
   * could drop the wake another call has just counted on.
   */
  async #wakeForNext() {
    const due = this.#events.nextDue();
    if (due === undefined) return;
    // Schedules have whole seconds; rounding down would wake before the reminder is due.
    const at = Math.ceil(due.getTime() / 1000);
    const now = Date.now() / 1000;
    const pending = await this.listSchedules();
    // The wake that is running now is still listed, with a time that has passed.
    if (pending.some((s) => s.callback === "wake" && s.time > now && s.time <= at)) return;
    await this.schedule(new Date(at * 1000), "wake");
  }
}
