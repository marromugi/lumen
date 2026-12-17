# lumen

個人エージェントのアプリ。

| 場所          | 中身                                                                                                                         |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `apps/ios`    | SwiftUI の iPhone アプリ。API のクライアントはサーバの OpenAPI からビルドのたびに swift-openapi-generator で生成する         |
| `apps/server` | Cloudflare Workers の Hono。`@hono/zod-openapi` のスキーマが API の型の元になる。記録は Agent（`src/agent`）の SQLite にある |

## 動かす

Node と pnpm の版は `.prototools` にある。アプリには Xcode と XcodeGen が要る。

```bash
pnpm install
pnpm dev:server
```

```bash
cd apps/ios && xcodegen generate && open Lumen.xcodeproj
```

`Lumen.xcodeproj` は `apps/ios/project.yml` から作る生成物で、git に入れない。設定を変えるときは `project.yml` を直して作り直す。
初めてビルドするとき、Xcode が OpenAPIGenerator のプラグインを信頼するか聞くので許可する。コマンドラインでは `xcodebuild` に `-skipPackagePluginValidation` を付ける。

アプリの接続先はビルド設定の `LUMEN_SERVER_URL`（既定は `http://localhost:8787`）。
サーバは既定でこの Mac からだけ繋がる。実機から繋ぐときは `HOST=0.0.0.0 pnpm dev:server` で起動し、接続先にこの Mac のアドレスを指定する。
認証はまだなく、開発サーバは保存した中身を見る機能も持つので、この間は同じネットワークの誰でも予定を読み書きできる。

記録は `apps/server/.wrangler/state` に残る。表を変えるときは `apps/server/src/agent/schema.ts` を直し、`pnpm --filter @lumen/server migration` が作る SQL を git に入れる。

## 確認する

`pnpm check` がサーバの生成、書式、lint、型検査、テストを実行する。

アプリは `apps/ios` で次を実行する。先に `pnpm generate` で `apps/server/openapi.json` を作っておく。

```bash
swift format lint --strict -r Lumen LumenTests
xcodegen generate
xcodebuild test -project Lumen.xcodeproj -scheme Lumen -destination 'platform=iOS Simulator,name=iPhone 18 Pro' -skipPackagePluginValidation -collect-test-diagnostics never
```

CI はこの両方を実行する。

`apps/server/openapi.json` は `pnpm generate` の生成物で、git に入れない。
