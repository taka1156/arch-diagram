// テスト用の図を組み立てる小さなヘルパー
import type {
  DiagramEdge,
  DiagramFile,
  DiagramNode,
  FrameNode,
  IconNode,
  TextNode,
} from "../../src/index";

export const icon = (
  id: string,
  x: number,
  y: number,
  extra: Record<string, unknown> = {},
): IconNode => ({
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
): TextNode => ({ id, type: "text", label: "T", x, y, ...extra });
export const frame = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  extra: Record<string, unknown> = {},
): FrameNode => ({ id, type: "frame", label: "", x, y, w, h, ...extra });
export const edge = (
  id: string,
  from: string,
  to: string,
  extra: Record<string, unknown> = {},
): DiagramEdge => ({ id, from, to, ...extra });

export const file = (
  nodes: Array<DiagramNode>,
  edges: Array<DiagramEdge> = [],
): DiagramFile => ({ v: 1, doc: { nodes, edges } });

/** 型に合わない中身も入れられる図（validate に渡す入力用） */
export const rawFile = (
  nodes: Array<unknown>,
  edges: Array<unknown> = [],
): { v: 1; doc: { nodes: Array<unknown>; edges: Array<unknown> } } => ({
  v: 1,
  doc: { nodes, edges },
});

/** 互いに十分離れた2つのアイコンと、それを繋ぐエッジ（全ルールを通る） */
export const okPair = (): DiagramFile =>
  file([icon("a", 0, 0), icon("b", 160, 0)], [edge("e1", "a", "b")]);
