import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { HTTPException } from "hono/http-exception";
import { Event, EventInput, EventQuery, Notification } from "./events/event.ts";
import type { Events } from "./events/event.ts";

const Health = z.object({ status: z.literal("ok") }).openapi("Health");

const Problem = z
  .object({
    error: z.enum(["invalid", "not_found"]),
    issues: z.array(z.object({ path: z.string(), message: z.string() })),
  })
  .openapi("Problem");

const json = <T extends z.ZodType>(description: string, schema: T) => ({
  description,
  content: { "application/json": { schema } },
});
const invalid = { 400: json("The request is not valid", Problem) };
const notFound = { 404: json("There is no such event", Problem) };
const params = z.object({ id: z.uuid() });
const body = { required: true, content: { "application/json": { schema: EventInput } } };

const getHealth = createRoute({
  method: "get",
  path: "/health",
  operationId: "getHealth",
  responses: { 200: json("The server is up", Health) },
});

const createEvent = createRoute({
  method: "post",
  path: "/events",
  operationId: "createEvent",
  request: { body },
  responses: { 201: json("The event as it was kept", Event), ...invalid },
});

const listEvents = createRoute({
  method: "get",
  path: "/events",
  operationId: "listEvents",
  request: { query: EventQuery },
  responses: {
    200: json("The events between the two instants, in order", z.array(Event)),
    ...invalid,
  },
});

const getEvent = createRoute({
  method: "get",
  path: "/events/{id}",
  operationId: "getEvent",
  request: { params },
  responses: { 200: json("The event", Event), ...invalid, ...notFound },
});

const replaceEvent = createRoute({
  method: "put",
  path: "/events/{id}",
  operationId: "replaceEvent",
  request: { params, body },
  responses: { 200: json("The event as it is now", Event), ...invalid, ...notFound },
});

const cancelEvent = createRoute({
  method: "delete",
  path: "/events/{id}",
  operationId: "cancelEvent",
  request: { params },
  responses: { 200: json("The event that was cancelled", Event), ...invalid, ...notFound },
});

const listNotifications = createRoute({
  method: "get",
  path: "/notifications",
  operationId: "listNotifications",
  responses: { 200: json("The latest 100 reminders that came due", z.array(Notification)) },
});

const missing = { error: "not_found" as const, issues: [] };

export function createApp(events: Events) {
  const app = new OpenAPIHono({
    defaultHook: (result, c) => {
      if (result.success) return undefined;
      const issues = result.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message,
      }));
      return c.json({ error: "invalid" as const, issues }, 400);
    },
  });
  app.onError((error, c) => {
    if (error instanceof HTTPException && error.status < 500) {
      // What the framework refuses before a schema sees it: broken JSON, another content type.
      const issues = [{ path: "", message: error.message }];
      return c.json({ error: "invalid" as const, issues }, 400);
    }
    console.error(error);
    return c.text("Internal Server Error", 500);
  });
  return app
    .openapi(getHealth, (c) => c.json({ status: "ok" as const }, 200))
    .openapi(createEvent, async (c) => c.json(await events.create(c.req.valid("json")), 201))
    .openapi(listEvents, async (c) => c.json(await events.list(c.req.valid("query")), 200))
    .openapi(getEvent, async (c) => {
      const event = await events.get(c.req.valid("param").id);
      return event === undefined ? c.json(missing, 404) : c.json(event, 200);
    })
    .openapi(replaceEvent, async (c) => {
      const event = await events.replace(c.req.valid("param").id, c.req.valid("json"));
      return event === undefined ? c.json(missing, 404) : c.json(event, 200);
    })
    .openapi(cancelEvent, async (c) => {
      const event = await events.cancel(c.req.valid("param").id);
      return event === undefined ? c.json(missing, 404) : c.json(event, 200);
    })
    .openapi(listNotifications, async (c) => c.json(await events.notifications(), 200));
}

export function openapiDocument(events: Events) {
  return createApp(events).getOpenAPI31Document({
    openapi: "3.1.0",
    info: { title: "lumen", version: "0.0.0" },
  });
}
