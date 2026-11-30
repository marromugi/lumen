import { getAgentByName } from "agents";
import { env } from "cloudflare:workers";
import { createApp } from "./app.ts";

export { Lumen } from "./agent/lumen.ts";

const me = () => getAgentByName(env.Lumen, "me");

export default createApp({
  create: async (input) => (await me()).createEvent(input),
  list: async (query) => (await me()).listEvents(query),
  get: async (id) => (await me()).getEvent(id),
  replace: async (id, input) => (await me()).replaceEvent(id, input),
  cancel: async (id) => (await me()).cancelEvent(id),
  notifications: async () => (await me()).listNotifications(),
});
