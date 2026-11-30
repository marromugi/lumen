import { defineConfig } from "orval";

export default defineConfig({
  lumen: {
    input: "../../apps/server/openapi.json",
    output: {
      target: "src/generated/client.ts",
      schemas: { path: "src/generated/schemas", type: "zod" },
      client: "fetch",
      clean: true,
      override: {
        fetch: { runtimeValidation: true, useRuntimeFetcher: true },
      },
    },
  },
});
