// AI に渡す図JSONの書き方（ツール説明と get_examples の戻り値で使う）。数値は core の定数から作る
import {
  FRAME_MIN_H,
  FRAME_MIN_W,
  GRID,
  MIN_NODE_GAP,
  TEXT_MARGIN,
} from "@arch-diagram/diagram-core";

export const FORMAT_GUIDE = {
  shape: '{ "v": 1, "doc": { "nodes": [...], "edges": [...] } }',
  nodes: {
    icon: '{ id, type: "icon", icon: <get_icon_catalog の id>, label?, x, y, size?: "s"|"m"|"l"|"xl" }。(x, y) はアイコンの中心',
    text: '{ id, type: "text", label, x, y, size?: "s"|"m"|"l" }。(x, y) は文字の中心',
    frame: `{ id, type: "frame", label?, x, y, w, h, color?: "#rrggbb", fill?: boolean }。(x, y) は左上。w ≥ ${FRAME_MIN_W}, h ≥ ${FRAME_MIN_H}。枠には線を繋げない`,
  },
  edges:
    '{ id, from, to, label?, style?: "solid"|"dashed", arrow?: "end"|"both"|"none", route?: "straight"|"elbow" }。from / to はアイコンかテキストのノード',
  layout: [
    `x, y（枠は w, h も）は ${GRID} の倍数`,
    "アイコンの大きさ（size: m）：中心から左右・上に 36px、下に 34px。ラベルがあると下に 1 行 19px 増え、ラベルの幅は 1 文字あたり全角 12px・半角 7.2px",
    `ノードどうし（ラベル込み）は ${MIN_NODE_GAP}px 以上離す。目安：横に並べるなら中心間 128〜192px、縦なら 128〜160px`,
    `枠の中のノードは、ラベルも含めて枠の線から ${TEXT_MARGIN}px 以上内側に入れる。枠の外なら ${TEXT_MARGIN}px 以上離す`,
    "枠の見出しは左上（y の上から約 30px）を使うので、枠の中のノードはその下に置く（枠の y + 80 くらいから）",
    "エッジのラベルは線の中点に出る。ラベルを付ける線は、両端のノードの間隔をラベルの幅より十分広く取る",
    'ID はノードとエッジを合わせて重複させない（例：ノード "web", "db"、エッジ "e1", "e2"）',
  ],
  workflow: [
    "get_icon_catalog で使うアイコンの id を確かめる",
    "get_examples の作例を参考に図JSONを作る",
    "validate_diagram で検査し、errors の message に従って直す。ok: true になるまで繰り返す",
    "ok: true になったら create_edit_url を呼び、返った URL を利用者に渡す",
  ],
} as const;
