import { defineConfig } from "orval";

export default defineConfig({
  lumen: {
    input: "../server/openapi.json",
    output: {
      target: "src/api/generated/client.ts",
      schemas: { path: "src/api/generated/schemas", type: "zod" },
      client: "fetch",
      clean: true,
      override: {
        fetch: { runtimeValidation: true, useRuntimeFetcher: true },
      },
    },
  },
});
