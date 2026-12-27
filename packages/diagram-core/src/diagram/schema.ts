// 図JSON v1 の形（既存エディター cf_diagram の localStorage / JSON 書き出しと同じ）
// 正本はこの v1 形式。新しいスキーマは作らない。

export const SCHEMA_VERSION = 1;
export const APP_ID = "cf_diagram";
/** 座標のグリッド（px） */
export const GRID = 16;
/** 枠の最小サイズ（エディターのリサイズ下限と同じ） */
export const FRAME_MIN_W = 96;
export const FRAME_MIN_H = 64;

export const NODE_TYPES = ["icon", "text", "frame"] as const;
export type NodeType = (typeof NODE_TYPES)[number];

export const ICON_SIZES = ["s", "m", "l", "xl"] as const;
export type IconSize = (typeof ICON_SIZES)[number];
export const TEXT_SIZES = ["s", "m", "l"] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

export const EDGE_STYLES = ["solid", "dashed"] as const;
export type EdgeStyle = (typeof EDGE_STYLES)[number];
export const EDGE_ARROWS = ["end", "both", "none"] as const;
export type EdgeArrow = (typeof EDGE_ARROWS)[number];
export const EDGE_ROUTES = ["straight", "elbow"] as const;
export type EdgeRoute = (typeof EDGE_ROUTES)[number];

/** 枠の色の候補（エディターのスウォッチ）。これ以外の #rrggbb も使える */
export const FRAME_COLORS = [
  "#8c959f",
  "#F38020",
  "#2563eb",
  "#1a7f37",
  "#8250df",
  "#d1242f",
] as const;

/** アイコンを置くノード。(x, y) はアイコンの中心 */
export interface IconNode {
  id: string;
  type: "icon";
  icon: string;
  label?: string;
  x: number;
  y: number;
  size?: IconSize;
}

/** 文字だけのノード。(x, y) は文字の中心 */
export interface TextNode {
  id: string;
  type: "text";
  label?: string;
  x: number;
  y: number;
  size?: TextSize;
}

/** グループの枠。(x, y) は左上、w / h は幅と高さ */
export interface FrameNode {
  id: string;
  type: "frame";
  label?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color?: string;
  fill?: boolean;
}

export type DiagramNode = IconNode | TextNode | FrameNode;

export interface DiagramEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
  style?: EdgeStyle;
  arrow?: EdgeArrow;
  route?: EdgeRoute;
}

export interface DiagramDoc {
  nodes: Array<DiagramNode>;
  edges: Array<DiagramEdge>;
}

/** エディターの表示設定（図の中身ではない） */
export interface DiagramSettings {
  iconColor: string;
  genericColor: string;
  /** 'auto' か #rrggbb */
  ghColor: string;
  iconSize: IconSize;
  snap: boolean;
  credit: boolean;
}

export const DEFAULT_SETTINGS: DiagramSettings = {
  iconColor: "#F38020",
  genericColor: "#57606a",
  ghColor: "auto",
  iconSize: "m",
  snap: true,
  credit: true,
};

/** 図ファイル。JSON 書き出し `{ app, v, doc, settings }` と localStorage `{ v, doc, settings, view }` の共通部分 */
export interface DiagramFile {
  app?: typeof APP_ID;
  v: typeof SCHEMA_VERSION;
  doc: DiagramDoc;
  settings?: Partial<DiagramSettings>;
}

export const isFrame = (n: DiagramNode): n is FrameNode => n.type === "frame";
export const isIcon = (n: DiagramNode): n is IconNode => n.type === "icon";
export const isText = (n: DiagramNode): n is TextNode => n.type === "text";

export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
