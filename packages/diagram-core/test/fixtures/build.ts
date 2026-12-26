// テスト用の図を組み立てる小さなヘルパー
import type { DiagramEdge, DiagramFile, DiagramNode } from "../../src/index";

export const icon = (
  id: string,
  x: number,
  y: number,
  extra: Record<string, unknown> = {},
): DiagramNode => ({
  id,
  type: "icon",
  icon: "workers",
  label: "",
  x,
  y,
  ...extra,
});
export const text = (
  id: string,
  x: number,
  y: number,
  extra: Record<string, unknown> = {},
): DiagramNode => ({ id, type: "text", label: "T", x, y, ...extra });
export const frame = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  extra: Record<string, unknown> = {},
): DiagramNode => ({ id, type: "frame", label: "", x, y, w, h, ...extra });
export const edge = (
  id: string,
  from: string,
  to: string,
  extra: Record<string, unknown> = {},
): DiagramEdge => ({ id, from, to, ...extra });

export const file = (
  nodes: Array<unknown>,
  edges: Array<unknown> = [],
): DiagramFile => ({ v: 1, doc: { nodes, edges } }) as DiagramFile;

/** 互いに十分離れた2つのアイコンと、それを繋ぐエッジ（全ルールを通る） */
export const okPair = (): DiagramFile =>
  file([icon("a", 0, 0), icon("b", 160, 0)], [edge("e1", "a", "b")]);
