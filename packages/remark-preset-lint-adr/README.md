# @taka1156/remark-preset-lint-adr

日本語で書いた ADR を検査する。[MADR](https://adr.github.io/madr/) の構成（検討した案、選んだ案とその理由）を日本語の見出しにしたもので、remark-lint のプリセットと、[madr-lint](https://github.com/knktkc/madr-lint) の共通設定からなる。

## 書式

```markdown
---
status: 採用
date: 2026-12-26
---

# 図はD1に保存する

## 状況

なぜ決める必要があったか。

## 検討した案

* D1：Cloudflare 内で完結する
* Neon：Postgres を使える

## 決定

選んだ案: 「D1」。理由: Cloudflare 内で完結するため。

* 決めたことの詳細

## 結果

* 得られるもの、失うもの
```

* 案が1つだけのときは、「ほかの案は比較していない」と書く
* 置き換えたときは、古い ADR を `status: 置き換え済み` と `superseded-by: ADR-NNNN` に、新しい ADR に `supersedes: ADR-NNNN` を書く

## 検査の分担

| 検査 | 担当 |
| --- | --- |
| 節の有無・順番・階層、空の節 | `adr-sections`（このパッケージ） |
| 決定の書き出し、選んだ案が一覧にあること | `adr-decision`（このパッケージ） |
| タイトルは1つ、箇条書きは `*` | remark-lint の既製のルール |
| ステータス、日付、ファイル名、番号の重複と抜け、相対リンク、置き換えの対応 | madr-lint |

## 使い方

利用する側に `remark-cli` と `madr-lint` も入れる。

```js
// docs/adr/.remarkrc.mjs
export { default } from '@taka1156/remark-preset-lint-adr';
```

```js
// madr-lint.config.mjs（リポジトリのルート）
export { default } from '@taka1156/remark-preset-lint-adr/madr-lint';
```

```sh
remark docs/adr --frail --quiet && madr-lint
```

節の名前と決定の書き出しは、ルールのオプションで変えられる（`remarkLintAdrSections`、`remarkLintAdrDecision`）。
