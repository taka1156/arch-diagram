---
status: 採用
date: 2026-12-17
---

# 0011. エディターを一旦hono/jsxのTSXにし、Reactに移すかはPh2で決める

## 状況

Ph1のエディターは、1つの `index.html` に約2,100行の素のJSを書いたもので、ビルドしていなかった。npm の素材をモジュールとして import するには（ADR-0010）、エディターをバンドルする必要がある。バンドルするなら、Ph2 を待たずに TSX にする。

## 検討した案

* hono/jsx（`hono/jsx/dom`）：Worker と同じ Hono でそろい、JSX が1種類で済み、実行時が小さい。React に近い hooks が使える
* React：周辺ライブラリと開発ツールが豊富。ただし実行時が大きく、サーバー側の hono/jsx と JSX が2種類混ざる
* JSX を使わない TS モジュール：差分は小さいが、UI の書きやすさは変わらない

## 決定

選んだ案: 「hono/jsx（`hono/jsx/dom`）」。理由: Worker と同じ Hono でそろい、JSX が1種類で済み、実行時が小さいため。

* エディターを Vite（`vp build`）でバンドルし、`dist/client` を wrangler の assets として配る
* UI は hono/jsx/dom の TSX で書く。一旦の選択とし、React に移すかは Ph2 の開始時に決める
* 移行は段階的に進める。先にビルドを切り替え、次に TSX に置き換える
* ブラウザ側は `src/client/tsconfig.json`（DOM、`jsxImportSource: hono/jsx/dom`）で型検査し、Worker 側と分ける
* 実ブラウザが無い環境でも動作を確かめられるよう、happy-dom 上でエディターを起動するテストを置く

## 結果

* 素材を import で扱え、UI を部品（App・Palette・Toolbar・CanvasView・Inspector・About）に分けられた
* 部品の分け方と状態の持ち方（`state.ts`）は、React に移るときにもそのまま使える
* JS は 208KB（gzip 51KB）から 253KB（gzip 68KB）に増えた。hono/jsx の実行部分と、ライセンス説明を HTML から JS に移した分
* hono/jsx は React より情報が少ない
* happy-dom はレイアウトを計算しないので、ドラッグ・ピンチ・PNG書き出しは実ブラウザで手で確かめる必要がある
