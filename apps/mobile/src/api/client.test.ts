import { createApp } from "@lumen/server/app";
import { noEvents } from "@lumen/server/no-events";
import { expect, test } from "vitest";
import { getHealth, serverFetch } from "./index.ts";

const toApp = serverFetch("http://lumen.test", async (input, init) =>
  createApp(noEvents).request(input, init),
);

test("the generated client reads the real server's answer", async () => {
  const res = await getHealth(undefined, toApp);
  expect(res).toMatchObject({ status: 200, data: { status: "ok" } });
});

test("an answer that doesn't match the schema is rejected", async () => {
  const wrong = serverFetch("http://lumen.test", async () => Response.json({ status: "nope" }));
  await expect(getHealth(undefined, wrong)).rejects.toThrow("invalid_value");
});
