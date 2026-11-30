declare namespace Cloudflare {
  interface Env {
    Lumen: DurableObjectNamespace<import("./agent/lumen.ts").Lumen>;
  }
}
