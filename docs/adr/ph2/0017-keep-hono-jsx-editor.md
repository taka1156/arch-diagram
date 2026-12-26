---
status: 採用
date: 2026-12-26
---

# 0017. エディターはReactに移さず、hono/jsxを続ける

## 状況

ADR-0011で、エディターを一旦 hono/jsx の TSX にし、React に移すかは Ph2 の開始時に決めるとした。Ph2 では、認証と複数の図の管理を進める。

## 検討した案

* hono/jsxを続ける
* Reactに移す：周辺ライブラリと開発ツールを使える

## 決定

選んだ案: 「hono/jsxを続ける」。理由: 今の構成で足りており、React への移行の手間に見合わないため。

* エディターは React に移さず、hono/jsx（`hono/jsx/dom`）を続ける
* Ph2 で足す画面も hono/jsx で書く

## 結果

* 移行の作業が無くなり、認証と図の管理に集中できる
* JSX は、Worker と同じ Hono の1種類のまま
* React 向けの周辺ライブラリは使えない。hono/jsx は React より情報が少ない
