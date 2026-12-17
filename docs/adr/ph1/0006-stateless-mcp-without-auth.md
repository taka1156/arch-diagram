# 0006. MCPは認証なしのステートレスなStreamable HTTPで提供する

- ステータス: 採用
- 日付: 2026-12-17

## 状況

`/mcp` の接続方式と認証の要否を決める必要があった。Ph1のツール（カタログ、作例、検証、編集URLの発行）は、どれも読み取りだけで、サーバー側に図を保存しない（ADR-0005）。認証は保存した図の所有者を判定するためのもので、MCP自体には要らない。

## 決定

- `/mcp` は認証なしの、ステートレスなStreamable HTTPで提供する
- `@hono/mcp` の `StreamableHTTPTransport` を `sessionIdGenerator: undefined`、`enableJsonResponse: true` で使い、MCPサーバーとトランスポートはリクエストごとに作る
- 編集URLのオリジンは、リクエストのURLから取る

## 結果

- セッションの状態を持たないので、Workerのどのインスタンスで受けても同じに動く
- 誰でも接続できる。公開する場合のレート制限は、未決定事項として残る
- Ph3で保存系のツールを足すときは、OAuthの権限（`diagrams:read` / `diagrams:write`）と合わせて認証を入れる
