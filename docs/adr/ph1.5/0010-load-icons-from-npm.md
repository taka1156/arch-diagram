---
status: 採用
date: 2026-12-17
---

# 0010. Octicons・Simple Icons・driver.jsはnpmから読み込み、Cloudflareの製品アイコンだけリポジトリに置く

## 状況

Ph1では、アイコンの実ファイルを taka1156/tool の `docs/vendor` から取得し、`apps/web/public/` に置いていた。未追跡のファイルは564件で、そのうち約510件がアイコンだった。差分が500件を超え、扱いにくかった。

* 置いていた Octicons（408個）・Simple Icons（33個）・driver.js は、npm の同じ版（`@primer/octicons@19.43.0`、`simple-icons@16.39.0`、`driver.js@1.3.5`）とバイト単位で一致した
* Cloudflareの製品アイコン（60個）の出どころは cloudflare-docs リポジトリの `src/icons` で、npm のパッケージは無い（`@cloudflare/kumo` にも含まれない）

## 検討した案

* npmのパッケージから読み込み、npmに無いCloudflareのアイコンだけを置く
* すべての実ファイルをリポジトリに置く：Ph1の形。差分が500件を超え、扱いにくい
* Cloudflareのアイコンをビルド時にGitHubから取得する：ビルドがネットワークに依存する
* Cloudflareのアイコンをgit依存として取り込む：リポジトリが巨大

## 決定

選んだ案: 「npmのパッケージから読み込み、npmに無いCloudflareのアイコンだけを置く」。理由: 置いていたファイルとnpmの同じ版がバイト単位で一致し、リポジトリに置く数を減らせるため。

* Octicons・Simple Icons・driver.js は、版を固定して npm の devDependencies に入れる
* アイコンは、仮想モジュール `virtual:icon-assets`（`apps/web/build/icon-assets.ts`）でカタログの `file` から `?url` の import を作る。カタログにあるものだけを出力に入れる
* 入っているパッケージの版がカタログのパスの版と違えば、ビルドを止める
* Cloudflareの製品アイコンは、`public/icons/` に置いたままコミットする

## 結果

* 未追跡のファイルは564件から約120件に減った。アイコンの中身は変わらない
* 素材の URL にハッシュが付く。そのため「`<URL>/<名前>-24.svg` で取れる」という固定 URL の案内はやめた
* Octicons・Simple Icons の版を上げるときは、カタログ（`icons.json` のパス）も合わせて作り直す必要がある
* Cloudflareの製品アイコンの更新は手作業のまま
