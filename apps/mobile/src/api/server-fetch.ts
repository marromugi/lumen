export type Fetch = typeof globalThis.fetch;

/** The generated client calls paths such as `/health`; this sends them to one server. */
export function serverFetch(baseUrl: string, fetch: Fetch = globalThis.fetch): Fetch {
  return (path, init) => {
    if (typeof path !== "string") throw new Error("the generated client passes a path string");
    return fetch(`${baseUrl}${path}`, init);
  };
}
