# 0013. pnpmの公開待機期間を緩めず、公開から日が浅い版は避けて固定する

- ステータス: 採用
- 日付: 2026-12-17

## 状況

wrangler と `@cloudflare/workers-types` を入れたとき、最新版は公開から日が浅く、pnpm の公開待機期間（minimum release age）に引っかかった。pnpm は `pnpm-workspace.yaml` に除外の設定（`minimumReleaseAgeExclude`）を自動で足していた。この待機期間は、公開直後に乗っ取られたパッケージを避けるための安全策である。

## 決定

- 公開待機期間の除外は足さない。自動で足されたものも外す
- 待機期間を過ぎた版を選び、版を固定して入れる（wrangler 4.172.1、`@cloudflare/workers-types` 5.20261210.1）
- その後に足した依存（happy-dom 21.0.4 など）も、公開から日が経った版を選ぶ

## 結果

- 安全策を緩めずに済み、インストールは「Lockfile passes supply-chain policies」で通る
- 最新版より少し古い版を使うことになる。版を上げるときは、待機期間を過ぎたことを確かめて手で上げる
