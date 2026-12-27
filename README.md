# arch-diagram

サービス構成図を、MCP経由でAIに作らせるためのサービス。Cloudflare Workers（Hono）上で、構成図エディターとMCPサーバー（`/mcp`）を動かす。

## 仕組み

1. AIが `get_icon_catalog` で使えるアイコンを、`get_examples` で作例を取得する
2. AIが図JSON（v1形式）を作る
3. `validate_diagram` のエラー文言を手がかりに、合格するまで直す
4. `create_edit_url` で編集URLを作り、利用者に渡す
5. 利用者がURLを開くと、エディターで図が表示され、編集・書き出し（SVG／PNG／draw.io／Mermaid／JSON）ができる

図はサーバーに保存しない。図は編集URLのハッシュ（`#d=`）に圧縮して入れるので、サーバーには送られない。

## 構成

```text
packages/diagram-core/   # 図JSONの型・検証・描画・書き出し・アイコンカタログ・作例（ブラウザでもWorkerでも動く）
apps/web/                # Worker（Hono。/mcp）と構成図エディター（hono/jsx）
docs/                    # 図JSON・MCPツールの説明、ADR
```

## 開発

Vite+（`vp`）を使う。devcontainer あり。使えるコマンドは各 package.json の `scripts` を見る。

- [package.json](package.json)
- [apps/web/package.json](apps/web/package.json)
- [packages/diagram-core/package.json](packages/diagram-core/package.json)

## MCPへの接続

```text
https://<オリジン>/mcp
```

認証なし、ステートレスな Streamable HTTP。

## ドキュメント

- [docs/spec.md](docs/spec.md)：開発計画、設計方針、フェーズごとのスコープ、未決定事項
- [docs/diagram-json.md](docs/diagram-json.md)：図JSON（v1）の形、検証のエラーコード
- [docs/mcp-tools.md](docs/mcp-tools.md)：MCPツールの入出力、エラーの形、編集URL
- [docs/adr/](docs/adr/)：設計判断の記録（ADR）
