# lumen

個人エージェントのアプリ。

| 場所          | 中身                                                                                 |
| ------------- | ------------------------------------------------------------------------------------ |
| `apps/mobile` | Expo（React Native）。`src/api` はサーバの OpenAPI から orval で生成するクライアント |
| `apps/server` | Hono。`@hono/zod-openapi` のスキーマが API の型の元になる                            |

## 動かす

Node と pnpm の版は `.prototools` にある。

```bash
pnpm install
pnpm dev:server
pnpm --filter @lumen/mobile ios
```

アプリの接続先は `EXPO_PUBLIC_SERVER_URL`（既定は `http://localhost:8787`）。
サーバは既定でこの Mac からだけ繋がる。実機から繋ぐときは `HOST=0.0.0.0 pnpm dev:server` で起動し、接続先にこの Mac のアドレスを指定する。

## 確認する

`pnpm check` が生成、書式、lint、型検査、テストを実行する。CI も同じものを実行する。

`apps/server/openapi.json` と `apps/mobile/src/api/generated` は `pnpm generate` の生成物で、git に入れない。
