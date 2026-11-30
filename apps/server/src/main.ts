import { serve } from "@hono/node-server";
import { z } from "zod";
import { createApp } from "./app.ts";

const env = z
  .object({
    HOST: z.string().default("localhost"),
    PORT: z.coerce.number().int().min(1).max(65535).default(8787),
  })
  .parse(process.env);

serve({ fetch: createApp().fetch, hostname: env.HOST, port: env.PORT }, () => {
  console.log(`listening on http://${env.HOST}:${env.PORT}`);
});
