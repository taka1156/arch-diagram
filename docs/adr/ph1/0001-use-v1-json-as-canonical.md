---
status: 採用
date: 2026-12-17
---

# 0001. 図JSONの正本は既存のv1形式とする

## 状況

既存の構成図エディター（taka1156/tool の `cf_diagram`）をWorkerに移植し、MCPからAIに図JSONを作らせる。図の形式を新しく設計し直すか、既存の形式をそのまま使うかを決める必要があった。

既存の形式は `doc = { nodes, edges }` で、localStorage には `{ v: 1, doc, settings, view }`、JSON書き出しには `{ app: 'cf_diagram', v: 1, doc, settings }` として保存されている。

## 検討した案

* 既存のv1形式をそのまま使う
* 図の形式を新しく設計し直す

## 決定

選んだ案: 「既存のv1形式をそのまま使う」。理由: 既存の localStorage の図と、書き出したJSONファイルがそのまま読めるため。

図JSONの正本は既存のv1形式とする。新しいスキーマは作らず、v1形式を型（`packages/diagram-core/src/diagram/schema.ts`）として書き起こす。

## 結果

* 既存の localStorage の図と、書き出したJSONファイルがそのまま読める。移植でゲストの図を失わない
* 旧形式（`{ nodes, edges }` だけ）は `migrate` で `{ v: 1, doc }` に包んで読む
* 形式の不便な点（アイコンIDの付け方が系統ごとに違う、など）はそのまま引き継ぐ。変えるときはスキーマ版を上げて `migrate` を足す
