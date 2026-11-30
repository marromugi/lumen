import { expect, test } from "vitest";
import { createApp } from "./app.ts";

test("GET /health answers ok", async () => {
  const res = await createApp().request("/health");
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ status: "ok" });
});
