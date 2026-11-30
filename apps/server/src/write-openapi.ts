import { writeFileSync } from "node:fs";
import { openapiDocument } from "./app.ts";
import { noEvents } from "./events/no-events.ts";

writeFileSync(
  new URL("../openapi.json", import.meta.url),
  `${JSON.stringify(openapiDocument(noEvents), null, 2)}\n`,
);
