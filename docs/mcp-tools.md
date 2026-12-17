# MCP ツール

`/mcp` で公開する MCP サーバー（Hono + `@hono/mcp`、認証なし、ステートレスな Streamable HTTP）。リクエストごとにサーバーとトランスポートを作り、セッションは持たない。応答は JSON（`enableJsonResponse`）。

実装：[apps/web/src/mcp/](../apps/web/src/mcp/)。図の検査・カタログ・作例・編集URLの圧縮は diagram-core をそのまま呼ぶ。

## 接続

```text
https://<オリジン>/mcp
```

ローカル：`pnpm dev`（`wrangler dev`）→ `http://localhost:8787/mcp`

## 想定する流れ

1. `get_icon_catalog` で使うアイコンの id を確かめる
2. `get_examples` で作例と書き方（`format`）を見る
3. 図JSONを作る
4. `validate_diagram` で検査し、`errors[].message` に従って `ok: true` になるまで直す
5. `create_edit_url` で URL を作って利用者に渡す

`validate_diagram` は URL を返さない（修正ループを途中で切り上げさせないため）。

## ツール

| ツール | 入力 | 戻り値（本文は JSON テキスト） |
| --- | --- | --- |
| `get_icon_catalog` | `query?` `category?` `family?` `include_all_octicons?` | `{ total, usage, categories, icons: [{ id, label, category, family, license, note? }] }`。既定では Octicons 全件（408 件）を除く。画像・パスは含めない |
| `get_examples` | `id?` | `{ format, examples: [{ id, title, description, diagram }] }` |
| `validate_diagram` | `diagram` | `{ ok, error_count, truncated?, errors, next_step }` |
| `create_edit_url` | `diagram` | 合格：`{ ok: true, url, length }`。不合格：`isError: true` で `{ ok: false, errors, ... }`（URL は返さない） |

### エラーの形

```json
{
  "code": "ICON_UNKNOWN",
  "kind": "structure",
  "path": "doc.nodes[0].icon",
  "node_id": "u",
  "message": "アイコン \"user\" はカタログにありません。近い候補: g-user。get_icon_catalog で実在するIDを確認して置き換えてください。"
}
```

- `code` は安定させる（一覧は [diagram-json.md](diagram-json.md)）
- 構造の問題を先に並べ、最大 50 件まで返す（超えたら `truncated: true`）
- 検査の結果としての不合格は `isError: false`。ツールの使い方の誤り（存在しない作例 ID、URL を作れない）は `isError: true`

## 編集URL

`https://<オリジン>/#d=<lz-string で圧縮した { v: 1, doc }>`。ハッシュはサーバーに送られずログにも残らない。オリジンはリクエストの URL から取る。

エディターは起動時と `hashchange` で `#d=` を読み、このブラウザに保存されている図があって内容が違うときは、置き換えてよいか確認する（OK で URL の図、キャンセルでいまの図のまま。置き換えても「元に戻す」で戻せる）。どちらでも読み込んだあとハッシュは消す。
