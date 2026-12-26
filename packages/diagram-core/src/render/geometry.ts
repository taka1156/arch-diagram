// ノード枠・エッジ経路・全体範囲の計算（既存エディターの nodeBox / rayBox / edgeGeom / bounds を移植）
import type {
  DiagramDoc,
  DiagramEdge,
  DiagramNode,
  FrameNode,
  IconNode,
  TextNode,
} from "../diagram/schema";

export const TEXT_FONT_SIZES = { s: 12, m: 15, l: 20 } as const;
export const ICON_SCALES = { s: 0.75, m: 1, l: 1.5, xl: 2 } as const;
/** アイコンのラベルの文字サイズと行の高さ */
export const ICON_LABEL_FS = 12;
export const ICON_LABEL_LH = 15;
export const EDGE_LABEL_FS = 11;
export const EDGE_LABEL_LH = 14;
export const FRAME_LABEL_FS = 13;

/** 中心からの相対範囲（l, t は負） */
export interface Box {
  l: number;
  r: number;
  t: number;
  b: number;
}
/** 絶対座標の矩形 */
export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export const lines = (s: string | undefined): Array<string> =>
  String(s || "").split("\n");

/** 文字幅の概算（全角は fs、半角は 0.6fs）。DOM を使わないので環境によらず同じ値になる */
export function textWidth(s: string, fs: number): number {
  let w = 0;
  for (const ch of s) {
    w += ch.charCodeAt(0) > 0x2e_80 ? fs : fs * 0.6;
  }
  return w;
}

const isKeyOf = <T extends object>(
  o: T,
  k: string,
): k is Extract<keyof T, string> => Object.hasOwn(o, k);
export const iconScale = (n: { size?: string }): number =>
  n.size !== undefined && isKeyOf(ICON_SCALES, n.size)
    ? ICON_SCALES[n.size]
    : 1;
export const textFontSize = (n: TextNode): number =>
  n.size !== undefined && isKeyOf(TEXT_FONT_SIZES, n.size)
    ? TEXT_FONT_SIZES[n.size]
    : 15;

/** ノード中心からの範囲（線の端を決める）。frame には使わない */
export function nodeBox(n: IconNode | TextNode): Box & { fs?: number } {
  if (n.type === "text") {
    const fs = textFontSize(n),
      ls = lines(n.label);
    const w = Math.max(24, ...ls.map((l) => textWidth(l, fs))),
      h = ls.length * fs * 1.35;
    return { l: -w / 2 - 8, r: w / 2 + 8, t: -h / 2 - 6, b: h / 2 + 6, fs };
  }
  const nl = n.label ? lines(n.label).length : 0,
    k = iconScale(n);
  return {
    l: -32 * k - 4,
    r: 32 * k + 4,
    t: -32 * k - 4,
    b: 32 * k + 2 + (nl ? nl * ICON_LABEL_LH + 4 : 0),
  };
}

/** アイコンのラベル部分（文字そのもの）の絶対矩形。ラベルが無ければ null */
export function iconLabelRect(n: IconNode): Rect | null {
  if (!n.label) {
    return null;
  }
  const ls = lines(n.label),
    c = 32 * iconScale(n);
  const hw = Math.max(...ls.map((l) => textWidth(l, ICON_LABEL_FS))) / 2;
  // 1行目のベースラインが c + 18。上端はベースライン − 文字サイズ
  const top = n.y + c + 18 - ICON_LABEL_FS;
  return {
    x0: n.x - hw,
    y0: top,
    x1: n.x + hw,
    y1: top + (ls.length - 1) * ICON_LABEL_LH + ICON_LABEL_FS + 3,
  };
}

/** ノードが占める絶対矩形（アイコンはカード＋ラベル幅を含む）。既存の bounds() と同じ範囲 */
export function nodeRect(n: DiagramNode): Rect {
  if (n.type === "frame") {
    return { x0: n.x, y0: n.y, x1: n.x + n.w, y1: n.y + n.h };
  }
  const b = nodeBox(n);
  let hw = 0;
  if (n.type !== "text" && n.label) {
    hw =
      Math.max(...lines(n.label).map((l) => textWidth(l, ICON_LABEL_FS))) / 2;
  }
  return {
    x0: n.x + Math.min(b.l, -hw),
    y0: n.y + b.t,
    x1: n.x + Math.max(b.r, hw),
    y1: n.y + b.b,
  };
}

/** 枠の見出しの絶対矩形。見出しが無ければ null */
export function frameLabelRect(f: FrameNode): Rect | null {
  if (!f.label) {
    return null;
  }
  // 見出しは (12, 22) がベースライン、13px 太字
  const w = textWidth(f.label, FRAME_LABEL_FS) * 1.05;
  return {
    x0: f.x + 12,
    y0: f.y + 22 - FRAME_LABEL_FS,
    x1: f.x + 12 + w,
    y1: f.y + 22 + 3,
  };
}

/** 中心 (n.x, n.y) から (tx, ty) へ向かう直線が箱の縁と交わる点 */
export function rayBox(
  n: IconNode | TextNode,
  tx: number,
  ty: number,
): { x: number; y: number } {
  const b = nodeBox(n),
    dx = tx - n.x,
    dy = ty - n.y;
  if (!dx && !dy) {
    return { x: n.x, y: n.y };
  }
  let t = Infinity;
  if (dx > 0) {
    t = Math.min(t, b.r / dx);
  } else if (dx < 0) {
    t = Math.min(t, b.l / dx);
  }
  if (dy > 0) {
    t = Math.min(t, b.b / dy);
  } else if (dy < 0) {
    t = Math.min(t, b.t / dy);
  }
  return { x: n.x + dx * t, y: n.y + dy * t };
}

export interface EdgeGeom {
  /** SVG path の d */
  d: string;
  /** ラベルを置く中点 */
  mx: number;
  my: number;
}

export type NodeLookup = (id: string) => DiagramNode | undefined;

export const nodeLookup = (doc: DiagramDoc): NodeLookup => {
  const m = new Map(doc.nodes.map((n) => [n.id, n]));
  return (id) => m.get(id);
};

/** エッジの経路。端のノードが無い、または枠のときは null */
export function edgeGeom(e: DiagramEdge, nodeOf: NodeLookup): EdgeGeom | null {
  const a = nodeOf(e.from),
    b = nodeOf(e.to);
  if (!a || !b || a.type === "frame" || b.type === "frame") {
    return null;
  }
  if (e.route === "elbow") {
    const ba = nodeBox(a),
      bb = nodeBox(b),
      dx = b.x - a.x,
      dy = b.y - a.y;
    if (Math.abs(dx) >= Math.abs(dy)) {
      const sx = a.x + (dx > 0 ? ba.r : ba.l),
        ex = b.x + (dx > 0 ? bb.l : bb.r),
        mx = (sx + ex) / 2;
      return { d: `M${sx} ${a.y}H${mx}V${b.y}H${ex}`, mx, my: (a.y + b.y) / 2 };
    }
    const sy = a.y + (dy > 0 ? ba.b : ba.t),
      ey = b.y + (dy > 0 ? bb.t : bb.b),
      my = (sy + ey) / 2;
    return { d: `M${a.x} ${sy}V${my}H${b.x}V${ey}`, mx: (a.x + b.x) / 2, my };
  }
  const p = rayBox(a, b.x, b.y),
    q = rayBox(b, a.x, a.y);
  return {
    d: `M${p.x} ${p.y}L${q.x} ${q.y}`,
    mx: (p.x + q.x) / 2,
    my: (p.y + q.y) / 2,
  };
}

/** エッジのラベル板（背景の白い角丸）の寸法。中心からの幅・高さ */
export function edgeLabelSize(label: string): { w: number; h: number } {
  const ls = lines(label);
  return {
    w: Math.max(...ls.map((l) => textWidth(l, EDGE_LABEL_FS))) + 10,
    h: ls.length * EDGE_LABEL_LH + 4,
  };
}

/** エッジのラベル板の絶対矩形。ラベルが無い・経路が引けないときは null */
export function edgeLabelRect(e: DiagramEdge, nodeOf: NodeLookup): Rect | null {
  if (!e.label) {
    return null;
  }
  const g = edgeGeom(e, nodeOf);
  if (!g) {
    return null;
  }
  const { w, h } = edgeLabelSize(e.label);
  return {
    x0: g.mx - w / 2,
    y0: g.my - h / 2,
    x1: g.mx + w / 2,
    y1: g.my + h / 2,
  };
}

/** 図全体の範囲。ノードが無ければ null */
export function bounds(
  doc: DiagramDoc,
): { x: number; y: number; w: number; h: number } | null {
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const n of doc.nodes) {
    const r = nodeRect(n);
    x0 = Math.min(x0, r.x0);
    y0 = Math.min(y0, r.y0);
    x1 = Math.max(x1, r.x1);
    y1 = Math.max(y1, r.y1);
  }
  if (x0 === Infinity) {
    return null;
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** 枠 f の中にあるか（アイコン・文字は中心、枠は全体で判定。既存エディターと同じ） */
export function insideFrame(f: FrameNode, n: DiagramNode): boolean {
  return n.type === "frame"
    ? n.x >= f.x &&
        n.y >= f.y &&
        n.x + n.w <= f.x + f.w &&
        n.y + n.h <= f.y + f.h
    : n.x >= f.x && n.x <= f.x + f.w && n.y >= f.y && n.y <= f.y + f.h;
}

export const nodesInFrame = (
  doc: DiagramDoc,
  f: FrameNode,
): Array<DiagramNode> =>
  doc.nodes.filter((n) => n.id !== f.id && insideFrame(f, n));

/** 枠を大きい順に（小さい枠が上に描かれる） */
export const sortedFrames = (doc: DiagramDoc): Array<FrameNode> =>
  doc.nodes
    .filter((n): n is FrameNode => n.type === "frame")
    .sort((a, b) => b.w * b.h - a.w * a.h);

/** 2つの矩形の隙間（重なっていれば負）。x・y 方向のうち大きい方 */
export function rectGap(a: Rect, b: Rect): number {
  const gx = Math.max(a.x0 - b.x1, b.x0 - a.x1);
  const gy = Math.max(a.y0 - b.y1, b.y0 - a.y1);
  return Math.max(gx, gy);
}

export const inflate = (r: Rect, d: number): Rect => ({
  x0: r.x0 - d,
  y0: r.y0 - d,
  x1: r.x1 + d,
  y1: r.y1 + d,
});

export const overlaps = (a: Rect, b: Rect): boolean =>
  a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
