---
status: 採用
date: 2026-12-17
---

# 0014. Honoは5系を使う

## 状況

Worker と エディター（hono/jsx/dom）は Hono 4.13.27 で作っていた。Hono 5.0.0 が 2026-12-08 に公開され、latest は 5.0.3（2026-12-14 公開）になった。4系に留める理由は、`@hono/mcp` 0.4.0 の peer である `hono-rate-limiter` 0.5.4 が `hono@^4.10.8` を要求していることだけだった。

調べた事実は次のとおり。

* `@hono/mcp` 自体の peer は `hono: *` で、5系を止めない
* `hono-rate-limiter` を読み込むのは `@hono/mcp/auth` だけで、このプロジェクトが使う `@hono/mcp`（StreamableHTTPTransport）は読み込まない
* 5系の破壊的変更（ESMのみ、`c.req.json()` が `unknown`、アダプターの分離、JSX属性がsignalを受けるなど）のうち、このプロジェクトに当たるものはない。使っているのは `Hono`、`c.json()`、`render`、`memo`、`useSyncExternalStore` だけで、`moduleResolution` は `bundler`
* 5.0.3 は公開から3日経っており、pnpm の公開待機期間（ADR-0013）を通る

## 検討した案

* 5系に上げる
* 4系に留める：`hono-rate-limiter` の peer が `hono@^4.10.8` を要求している

## 決定

選んだ案: 「5系に上げる」。理由: 4系に留める理由は peer の不一致だけで、その経路は使っておらず、当たる破壊的変更も無いため。

* `hono` を `^5.0.3` にする
* `hono-rate-limiter` の peer の不一致（`pnpm peers check` の警告）は、使わない経路なので許容する

## 結果

* 最新の系列に乗れ、4系のサポートが終わるときに移行しなくて済む
* lint・型検査・テスト138件・ビルド・wrangler dev での `/mcp`（tools/list、tools/call）はすべて通った
* インストールのたびに peer の警告が出る。`@hono/mcp/auth`（OAuth）を使うときや、`hono-rate-limiter` が5系に対応したときに見直す
