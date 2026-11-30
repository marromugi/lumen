import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";

const Health = z.object({ status: z.literal("ok") }).openapi("Health");

const getHealth = createRoute({
  method: "get",
  path: "/health",
  operationId: "getHealth",
  responses: {
    200: {
      description: "The server is up",
      content: { "application/json": { schema: Health } },
    },
  },
});

export function createApp() {
  return new OpenAPIHono().openapi(getHealth, (c) => c.json({ status: "ok" as const }, 200));
}

export function openapiDocument() {
  return createApp().getOpenAPI31Document({
    openapi: "3.1.0",
    info: { title: "lumen", version: "0.0.0" },
  });
}
