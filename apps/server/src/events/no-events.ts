import type { Events } from "./event.ts";

/** For what makes the app without serving events: the OpenAPI document, and tests of other routes. */
export const noEvents: Events = {
  create: unserved,
  list: unserved,
  get: unserved,
  replace: unserved,
  cancel: unserved,
  notifications: unserved,
};

async function unserved(): Promise<never> {
  throw new Error("this app was made without events");
}
