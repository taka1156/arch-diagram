---
status: 採用
date: 2027-01-02
supersedes: ADR-0031
---

# 0032. ADRの検査は切り出したremark-preset-lint-madrで行う

## 状況

ADR-0031 では、検査の設定と自作のルールを `packages/remark-preset-lint-adr` に置き、ほかのプロジェクトでも使う前提にしていた。vp でも同じ検査を使うことになり、これを taka1156/remark-preset-lint-madr に切り出して、GitHub のリリースで tgz を配るようにした。remark-cli と madr-lint はそのパッケージの依存に入っていて、`remark-preset-lint-madr lint` で両方を回せる。書式の決まりは ADR-0031 から変えない。

## 検討した案

* remark-preset-lint-madr の tgz を使う：ルールが1か所にまとまる
* このリポジトリの packages/remark-preset-lint-adr を使い続ける：外の依存が増えない

## 決定

選んだ案: 「remark-preset-lint-madr の tgz を使う」。理由: 同じルールを2か所で保守すると、直すたびにずれるため。

* 節は「状況・検討した案・決定・結果」の順に置く
* 決定は「選んだ案: 「…」。理由: …」で始める。選んだ案は、検討した案の一覧から選ぶ
* 案が1つだけのときは、「ほかの案は比較していない」と書く
* ステータスと日付は、先頭の front matter に書く
* 検査は remark-preset-lint-madr のリリースの tgz を devDependencies に入れ、`lint:adr` で `remark-preset-lint-madr lint` を回す。remark-cli と madr-lint は直接入れない
* `packages/remark-preset-lint-adr` は消す

## 結果

* ルールは remark-preset-lint-madr の1か所で直せば済む
* ルールを変えるには、remark-preset-lint-madr をリリースしてから、このリポジトリの tgz の URL を上げる手間が掛かる
* CI の madr-lint は、GitHub の注釈（`--format github`）を出さなくなる
