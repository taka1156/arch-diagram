# 図JSON（v1）

構成図のデータ形式。既存エディター（taka1156/tool の `cf_diagram`）の形式をそのまま正本にしている。型は [packages/diagram-core/src/diagram/schema.ts](../packages/diagram-core/src/diagram/schema.ts)。

## 形

```json
{
  "v": 1,
  "doc": {
    "nodes": [
      { "id": "f1", "type": "frame", "label": "Cloudflare", "x": 128, "y": -112, "w": 480, "h": 336, "color": "#F38020", "fill": true },
      { "id": "w", "type": "icon", "icon": "workers", "label": "Workers", "x": 400, "y": 48 },
      { "id": "t", "type": "text", "label": "メモ", "x": 0, "y": 160, "size": "m" }
    ],
    "edges": [{ "id": "e1", "from": "w", "to": "t", "label": "", "style": "solid", "arrow": "end", "route": "straight" }]
  }
}
```

| 置き場所 | 形 |
| --- | --- |
| JSON 書き出し | `{ app: "cf_diagram", v: 1, doc, settings }` |
| localStorage（キー `webtools:cf_diagram`） | `{ v: 1, doc, settings, view }` |
| 編集URL（`#d=`） | `{ v: 1, doc }` を lz-string（`compressToEncodedURIComponent`）で圧縮 |
| MCP の入力 | `{ v: 1, doc }`（`app` / `settings` は付いていてもよい） |

## ノード

| type | 項目 | 座標の意味 |
| --- | --- | --- |
| `icon` | `id` `icon` `label?` `x` `y` `size?`（`s` `m` `l` `xl`、省略時 `m`） | アイコンの中心 |
| `text` | `id` `label` `x` `y` `size?`（`s` `m` `l`） | 文字の中心 |
| `frame` | `id` `label?` `x` `y` `w` `h` `color?`（`#rrggbb`）`fill?` | 左上 |

## エッジ

`id` `from` `to` `label?` `style?`（`solid` / `dashed`）`arrow?`（`end` / `both` / `none`）`route?`（`straight` / `elbow`）。`from` / `to` はアイコンかテキストのノード（枠には繋げない）。

## 検証（`validate`）

MCP の `validate_diagram` / `create_edit_url` とエディターの読み込みが、[validate.ts](../packages/diagram-core/src/validate/validate.ts) の同じ判定を使う。

- **構造**（`kind: "structure"`）：読めない・壊れている。エディターはその要素を除いて読み込み、内容を画面に表示する（黙って捨てない）
- **レイアウト**（`kind: "layout"`）：読めるが見た目が悪い。MCP では不合格になる。エディターの読み込みでは見ない

| コード | 種類 | 内容 |
| --- | --- | --- |
| `JSON_PARSE_ERROR` | 構造 | 文字列が JSON として読めない |
| `ROOT_INVALID` | 構造 | オブジェクトでない・`doc` が無い |
| `VERSION_UNSUPPORTED` | 構造 | `v` が 1 でない |
| `FIELD_MISSING` / `FIELD_INVALID` | 構造 | 必須項目が無い・型や値が違う |
| `FIELD_UNKNOWN` | 構造 | 使えない項目がある（描画はできるので、エディターは要素を残す） |
| `NODE_TYPE_INVALID` | 構造 | `type` が `icon` `text` `frame` 以外 |
| `ICON_UNKNOWN` | 構造 | カタログに無いアイコン（近い候補を文言に入れる） |
| `NODE_ID_DUPLICATE` / `EDGE_ID_DUPLICATE` / `ID_CONFLICT` | 構造 | ID の重複（ノードとエッジの間も） |
| `EDGE_ENDPOINT_MISSING` | 構造 | 接続先のノードが無い |
| `EDGE_ENDPOINT_INVALID` | 構造 | 接続先のノード自体に構造の問題がある（ノード側を直せば解消） |
| `EDGE_ENDPOINT_FRAME` | 構造 | 枠に繋いでいる |
| `EDGE_SELF_LOOP` / `EDGE_DUPLICATE` | 構造 | 自分自身へ・同じ向きの重複 |
| `OFF_GRID` | レイアウト | `x` `y`（枠は `w` `h` も）が 16 の倍数でない |
| `FRAME_TOO_SMALL` | レイアウト | 枠が 96×64 未満 |
| `NODES_TOO_CLOSE` | レイアウト | ノード（ラベル込み）の隙間が 16px 未満 |
| `NODE_ON_FRAME_BORDER` | レイアウト | ノード（ラベル込み）が枠の線にかかる・5px 未満 |
| `FRAMES_OVERLAP` | レイアウト | 枠どうしが一部だけ重なる（入れ子は可） |
| `FRAME_LABEL_TOO_WIDE` / `FRAME_LABEL_BLOCKED` | レイアウト | 枠の見出しが収まらない・ノードと 5px 未満 |
| `EDGE_LABEL_OVERLAP` | レイアウト | 線のラベル板がノードや他のラベルに重なる |
| `EDIT_URL_TOO_LONG` | レイアウト | 編集URLが上限を超える |

### 数値の決め方

- 文字の余白「5pt」は、SVG の座標単位（px）で 5 として扱う（`TEXT_MARGIN`）
- 線のラベル板は文字の左右に 5px の余白を含むので、板そのものが重ならなければよいとした。文字幅は概算のため、端の 1px までの接触は許す
- 文字幅は DOM を使わない概算（全角 = 文字サイズ、半角 = 0.6 倍）。ブラウザでもサーバーでも同じ結果になる

## 編集URLの長さ（実測、2026-12-17）

上限は暫定で **8000 文字**（`MAX_EDIT_URL_LENGTH`）。オリジンとパスに 100 文字を見込む。

| 図 | ハッシュ（`#d=...`）の長さ |
| --- | --- |
| 作例 cloudflare-basic（6 ノード・4 エッジ） | 660 |
| 作例 ci-deploy-workers（9 ノード・7 エッジ） | 953 |
| アイコン 40 個を直列に繋いだ図 | 2,833 |
| アイコン 100 個を直列に繋いだ図 | 5,857 |

ハッシュはサーバーに送られないので、上限を決めるのはブラウザよりも「AI クライアントや共有先が URL を途中で切らないか」。実際のクライアントで切れずに開けるかを見て調整する。
