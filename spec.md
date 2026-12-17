# サービス構成図 MCP 開発計画

## 概要

サービス構成図を、MCP経由でAIに作らせるためのサービス。

土台は既存の構成図エディター（taka1156/tool の `docs/feat/cf_diagram.html`）。これをCloudflare Workers（Hono）に載せ、`/mcp` を足す。

検証したい仮説は、AIがアイコンカタログと作例を取得し、図JSONを生成し、`validate` の修正ループを回して、まともな構成図を作れるかどうか。

| フェーズ | 内容 |
| --- | --- |
| Ph1 | 既存エディターを移植し、Hono＋MCPで図を作れるようにする |
| Ph1.5 | エディターを一旦hono/jsxのTSXにし、アイコンとdriver.jsをnpmから読み込む |
| Ph2 | フロントエンドをReactにする |
| Ph3 | git管理による履歴、認証、複数プロジェクト管理 |

## 既存エディターの現状（2026-12-17 時点で確認）

- 1ファイル（約140KB）の素のJS。ビルドなし
- 図の形式は `doc = { nodes, edges }`
  - node: `id` / `type`（`icon` `text` `frame`）/ `icon` / `label` / `x` / `y`
  - frame のみ `w` / `h` / `color` / `fill`
  - edge: `id` / `from` / `to` / `label` / `style` / `arrow` / `route`
- グリッドは16px
- localStorage保存あり。キーは `webtools:cf_diagram`、中身は `{ v: 1, doc, settings, view }`
- JSON書き出しは `{ app: 'cf_diagram', v: 1, doc, settings }`
- 書き出しはSVG、PNG（2倍）、draw.io、Mermaid、アイコン一覧で、すべてブラウザ内で完結
- アイコンは3系統。IDの付け方は系統ごとに違う
  - Cloudflare公式（62個）: `workers` `r2` など
  - GitHub Octicons: Octiconsの名前
  - Simple Icons: `si-<slug>`
  - 汎用: `g-user` など（SVGをコード内に持つ）
- 出典ごとのクレジット文言を持つ
- 読み込み時の検証（`validDoc`）は、不正なノードや接続先のないエッジを**黙って捨てる**だけで、エラーを返さない
- URLハッシュは `#about` をタブ切り替えに使っている

## 設計方針

- フルDDDは採用しない。複雑さの中心は業務ルールではなく、図JSONの構造・座標・検証にあるため
- オニオンアーキテクチャを薄く適用する。中心に検証コアを置き、MCPとブラウザは外側のアダプターとして扱う
- **図JSONの正本は既存の v1 形式とする。** 既存のlocalStorageとJSONファイルがそのまま読めるため。新スキーマは作らない
- 図JSONは型・スキーマ・純粋関数で扱い、クラスに閉じ込めない
- 検証はcoreの1か所に一本化する。MCPの `validate_diagram` とエディターの読み込みが同じ判定を使う。黙って捨てる動きはやめ、エディター側は「何が悪いか」を表示する
- 描画（SVG組み立て）と書き出しのロジックは、DOM操作から切り離してcoreに寄せる。Ph2のReact化で書き直す範囲をUIの外側だけにするため
- サーバー側では図を保存しない。保存・履歴・共有は認証とセットでPh3
- 画像・XMLの生成はサーバーで行わず、ブラウザ側の書き出しに任せる（既存のまま）

## Ph1: 既存エディターの移植とMCP対応

### スコープ

- 既存エディターをWorker配下に移植（素のJSのまま。localStorage保存も含めて現状の機能を維持）
- 図JSONのスキーマと型（v1形式を型として書き起こす）
- `validate` / `normalize`（純粋関数。エディターの `validDoc` を置き換える）
- 描画・書き出しロジックのcoreへの切り出し
- アイコンカタログ（既存の `ICONS` から生成。座標なし。ID・ラベル・カテゴリ・系統・ライセンス情報）
- 作例JSON（座標あり。既存の `sampleDoc` を最初の1件にする）
- MCPサーバー（Hono、認証なし、ステートレスなStreamable HTTP、`/mcp`）
- 編集URLの生成と、エディターでの読み込み

### MCPツール

| ツール | 役割 |
| --- | --- |
| `get_icon_catalog` | 使えるアイコン一覧を返す。存在しないアイコン名の捏造を防ぐ |
| `get_examples` | 作例JSONを返す。few-shotの貼り付けを不要にする |
| `validate_diagram` | 図JSONを機械的に検査し、直せる形のエラーを返す |
| `create_edit_url` | validate合格後にAIが能動的に呼ぶ。サーバー側でも再検証し、不合格ならURLを返さない |

`validate_diagram` の戻り値に毎回編集URLを付けない。修正ループが途中で切り上げられるのを防ぐため。

### validateのルール

- スキーマ適合（必須項目、型、スキーマ版 `v: 1`）
- `type` が `icon` `text` `frame` のいずれかであること
- `icon` ノードのアイコンがカタログに実在すること
- エッジの接続先ノードが存在すること
- ノードID・エッジIDの重複がないこと
- 座標が16pxグリッドに整合していること
- frame の `w` / `h` が最小値（既存の 96 / 64）以上であること
- 文字列の上下左右に5pt以上の余白があること
- ノード同士が詰まりすぎていないこと
- 編集URLにしたときの長さが上限（8000文字、ADR-0016）を超えないこと

エラーは、安定したエラーコード、対象のノードID／エッジID、AIが次に何を直せばいいか分かる文言で返す。

### 編集URL

- 図JSONをlz-stringで圧縮し、`#d=<圧縮文字列>` としてURLのハッシュに入れる
  - ハッシュに入れるのは、サーバーに送られず、ログにも残らないため
  - `d=` を付けるのは、既存の `#about` と衝突させないため
- エディターは起動時に `#d=` があれば復元する。localStorageの内容を上書きする前に確認を出すかはPh1中に決める
- 圧縮までがcore、URLの組み立ては外側（オリジンを知っているのは外側のため）

### 完了条件

AIクライアントからMCPに接続し、指示だけで以下が通ること。

1. アイコンカタログと作例を取得する
2. 図JSONを生成する
3. `validate_diagram` の不合格を、エラー文言だけを手がかりに自分で直す
4. validateに合格する
5. `create_edit_url` で得たURLを開くと、移植したエディターで図が表示され、編集・書き出しができる

通らなければ、直す対象はツール説明とエラー文言の設計。

### Ph1でやらないこと

- 認証（ログイン、OAuth、同意画面）
- サーバーへの図の保存、一覧、履歴、共有
- React化、エディターの機能追加
- サーバー側でのSVG／PNG／XML生成

## ディレクトリ構成（Ph1）

```text
arch-diagram/
├── package.json
├── pnpm-workspace.yaml
│
├── packages/
│   └── diagram-core/              # ブラウザでもWorkerでも動く中心
│       ├── src/
│       │   ├── diagram/
│       │   │   ├── schema.ts      # v1形式のスキーマと型
│       │   │   ├── normalize.ts   # 正規化（順序・座標の丸め）
│       │   │   └── migrate.ts     # スキーマ版の移行（今はv1のみ）
│       │   ├── validate/
│       │   │   ├── validate.ts    # 検証の入口（MCPとエディターで共用）
│       │   │   ├── rules.ts
│       │   │   └── messages.ts    # AIが直せる形のエラー文言
│       │   ├── render/
│       │   │   ├── geometry.ts    # ノード枠・エッジ経路・全体範囲
│       │   │   └── svg.ts         # SVG文字列の組み立て（DOMに依存しない）
│       │   ├── export/
│       │   │   ├── drawio.ts
│       │   │   └── mermaid.ts
│       │   ├── catalog/
│       │   │   ├── icons.json     # アイコンのメタデータ（既存のICONSから生成）
│       │   │   ├── credits.ts     # 出典ごとのクレジット
│       │   │   └── catalog.ts
│       │   ├── examples/
│       │   │   └── *.json         # 作例（座標あり）
│       │   ├── edit-url/
│       │   │   ├── encode.ts      # lz-string圧縮
│       │   │   └── decode.ts
│       │   └── index.ts           # 公開入口はここだけ
│       └── test/
│           ├── validate.test.ts
│           ├── normalize.test.ts
│           ├── render.test.ts
│           └── fixtures/
│
├── apps/
│   └── web/                       # Worker1本（Hono。/mcp＋エディター）
│       ├── src/
│       │   ├── index.ts           # Honoのルーティング
│       │   └── mcp/
│       │       ├── server.ts      # ツール登録
│       │       ├── schemas.ts     # MCP入力の形
│       │       ├── errors.ts      # coreのエラーをMCP形式へ変換
│       │       └── tools/
│       │           ├── get-icon-catalog.ts
│       │           ├── get-examples.ts
│       │           ├── validate-diagram.ts
│       │           └── create-edit-url.ts
│       ├── public/
│       │   ├── index.html         # 移植したエディター（素のJS、coreを読み込む）
│       │   └── icons/             # アイコン実ファイル（3系統）
│       └── wrangler.jsonc
│
├── evals/
│   └── validate-loop.eval.ts      # AIがエラーを見て直せるかの評価
└── docs/
    ├── diagram-json.md
    └── mcp-tools.md
```

### 置き場所の判断

- coreをパッケージに切る理由は、エディター（ブラウザ）とMCP（Worker）の両方で使うため。サーバー専用コードが混ざるとビルドで落ちる形にし、境界を仕組みで守る
- エディターはPh1では素のJSのまま `public/` に置き、coreのビルド成果物を読み込む。Ph2でReactに置き換える
- 描画はSVG文字列を返す純粋関数としてcoreに置く。エディターはそれをDOMに差し込むだけにする。PNG書き出しはCanvasが要るのでエディター側に残す
- アイコンはメタデータ（core）と実ファイル（`public/icons/`）を分ける。MCPが返すカタログに画像を埋め込まない
- 作例JSONはcoreに置き、テストで全作例がvalidateを通ることを保証する
- app層（UseCase）はPh1では作らない。MCPツールがcoreを直接呼ぶ2層で足りる
- `domain/` `entities/` `repositories/` のようなDDDのフォルダ名は使わず、中身で名前を付ける

## テストと評価

- core: 検証ルールの分岐網羅（C1）と条件網羅（C2）を表で洗い出してテストする
- core: 描画はSVG文字列のスナップショットではなく、ノード枠・エッジ経路などの計算結果を検証する
- 移植の回帰: 既存エディターで保存したv1 JSONを読み込み、同じ図になることを確認する
- MCPアダプター: ツール一覧、入力スキーマ、エラー形式の契約テスト
- 作例: 全作例がvalidateを通ることをCIで保証する
- eval: AIがvalidateのエラー文言だけで修正ループを回せるかを、CIの合否とは分けて評価する

## Ph1.5: エディターを一旦hono/jsxのTSXにする

Ph1の直後に、Ph2を待たずにエディターをTSXへ置き換える。Reactではなく、一旦hono/jsx（`hono/jsx/dom`）にする。

### 理由

- Ph1ではアイコンの実ファイル（約500件）をリポジトリに置くため、差分が大きい。npmパッケージから読み込めば、リポジトリに置かずに済む
- npmの素材をモジュールとしてimportするには、エディターをバンドルする必要がある。バンドルするならTSXにする
- hono/jsxを選んだのは、Workerと同じHonoでそろい、JSXが1種類で済み、実行時が小さいため
- Reactに移すかはPh2で改めて決める

### スコープ

- ビルド：エディターをVite（`vp build`）でバンドルし、`dist/client` をwranglerのassetsとして配る
  - 開発は `vp dev`（エディターだけ）と `dev:worker`（Workerも含む）
- 素材：Octicons（`@primer/octicons`）、Simple Icons（`simple-icons`）、driver.jsをnpmから読み込む。版は固定する
  - `virtual:icon-assets`（`apps/web/build/icon-assets.ts`）が、カタログの `file` から `?url` のimportを作る。カタログにあるものだけが出力に入る
  - 入っているパッケージの版がカタログの版と違えば、ビルドを止める
  - Cloudflareの製品アイコンはnpmに無いので、`public/icons/` に置いたままにする
  - コピー用スクリプトと、coreのIIFEビルド（`window.DiagramCore`）は廃止する
- UI：`apps/web/src/client/` に部品と状態を置く
  - 部品はApp・Palette・Toolbar・CanvasView・Inspector・About
  - 状態は1つのオブジェクト（`state.ts`）に持ち、変更の種類ごとに通知する（`useSyncExternalStore`）
  - キャンバスは、coreが返すSVG文字列をref経由で差し込む。ドラッグ中に部品全体を描き直さないため。描画結果はPh1と同じ
- 型：ブラウザ側は `src/client/tsconfig.json`（DOM、`jsxImportSource: hono/jsx/dom`）で検査し、Worker側と分ける
- テスト：happy-dom上でエディターを起動し、主な操作が通ることを確かめる
  - 対象は追加・元に戻す・ラベル編集・削除・編集URL・タブ・テーマ・JSON保存

```text
apps/web/
├── index.html             # 外枠だけ。src/client/main.tsx を読み込む
├── vite.config.ts         # エディターのビルド（dist/client）
├── build/
│   └── icon-assets.ts     # virtual:icon-assets（カタログ → 素材のURL）
├── public/icons/          # Cloudflareの製品アイコンだけ
├── src/
│   ├── index.ts           # Worker（Hono。/mcp）
│   ├── mcp/
│   └── client/            # エディター（hono/jsx/dom）
│       ├── main.tsx
│       ├── components/
│       ├── state.ts
│       └── ...
└── test/client/           # エディターのDOMテスト
```

### Ph1.5でやらないこと

- Reactへの移行、エディターの機能追加
- 実ブラウザでのドラッグ・ピンチ・PNG書き出しの自動テスト（happy-domはレイアウトを計算しないため、手で確認する）

JSはPh1より増える（目安：253KB／gzip 68KB。Ph1は208KB／51KB）。hono/jsxの実行部分と、ライセンス説明をHTMLからJSに移す分

## Ph2: フロントエンドをReactにする

- Ph1.5でhono/jsxのTSXにする。Reactに移すかはPh2の開始時に決める。部品の分け方と状態の持ち方はそのまま使える
- エディターをReactで作り直す。描画・書き出し・検証はcoreをそのまま使う
- localStorage保存は既存のキーと形式を引き継ぎ、移行時にゲストの図を失わない
- 書き出し（SVG／PNG／draw.io／Mermaid／JSON）とクレジット合成の整備

## Ph3: git管理による履歴、認証、複数プロジェクト管理

- GitHubログイン（Better Auth想定。Void採用もここで再検討）
- アカウントごとのプロジェクトと図の管理、localStorageの図の取り込み
- git管理による履歴（Cloudflare Artifacts想定）
- MCPへの保存・取得・一覧ツールの追加と、OAuth権限（`diagrams:read` / `diagrams:write`）

認証は、保存した図の所有者を判定するために必要になるもので、MCP自体のためではない。Ph1のMCPは公開の読み取り専用ツールとして、認証なしで接続できる形を維持する。

## 未決定事項

- サービス名とドメイン
- 公開MCPエンドポイントのレート制限の要否と方式
- `#d=` で開いたとき、既存のlocalStorageの図とどちらを優先するか
- `@hono/mcp` がWorkers上のStreamable HTTPで問題なく動くか（未検証）
