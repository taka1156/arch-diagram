// 正規化：項目の順序をそろえ、座標をグリッドに丸め、エッジの省略値を埋める（入力は検証済みの前提）
import { FRAME_MIN_H, FRAME_MIN_W, GRID, SCHEMA_VERSION } from "./schema";
import type {
  DiagramDoc,
  DiagramEdge,
  DiagramFile,
  DiagramNode,
} from "./schema";

export interface NormalizeOptions {
  /** 座標を GRID に丸める（既定 true） */
  snap?: boolean;
}

export function normalizeNode(
  n: DiagramNode,
  opts: NormalizeOptions = {},
): DiagramNode {
  const snap = opts.snap !== false;
  const r = (v: number) => (snap ? Math.round(v / GRID) * GRID : Math.round(v));
  const label = n.label ?? "";
  switch (n.type) {
    case "icon": {
      const out: DiagramNode = {
        id: n.id,
        type: "icon",
        icon: n.icon,
        label,
        x: r(n.x),
        y: r(n.y),
      };
      // エディターは「中」を size なしで持つ
      if (n.size && n.size !== "m") {
        out.size = n.size;
      }
      return out;
    }
    case "text":
      return {
        id: n.id,
        type: "text",
        label,
        size: n.size ?? "m",
        x: r(n.x),
        y: r(n.y),
      };
    case "frame": {
      const out: DiagramNode = {
        id: n.id,
        type: "frame",
        label,
        x: r(n.x),
        y: r(n.y),
        w: Math.max(FRAME_MIN_W, r(n.w)),
        h: Math.max(FRAME_MIN_H, r(n.h)),
      };
      if (n.color !== undefined) {
        out.color = n.color;
      }
      if (n.fill !== undefined) {
        out.fill = n.fill;
      }
      return out;
    }
  }
}

export const normalizeEdge = (e: DiagramEdge): DiagramEdge => ({
  id: e.id,
  from: e.from,
  to: e.to,
  label: e.label ?? "",
  style: e.style ?? "solid",
  arrow: e.arrow ?? "end",
  route: e.route ?? "straight",
});

export const normalizeDoc = (
  doc: DiagramDoc,
  opts: NormalizeOptions = {},
): DiagramDoc => ({
  nodes: doc.nodes.map((n) => normalizeNode(n, opts)),
  edges: doc.edges.map(normalizeEdge),
});

/** 図ファイルの正規化。app・settings はそのまま引き継ぐ（view などエディター内部の項目は落とす） */
export function normalizeFile(
  file: DiagramFile,
  opts: NormalizeOptions = {},
): DiagramFile {
  const out: DiagramFile = {
    v: SCHEMA_VERSION,
    doc: normalizeDoc(file.doc, opts),
  };
  if (file.app) {
    out.app = file.app;
  }
  if (file.settings) {
    out.settings = file.settings;
  }
  return out;
}
