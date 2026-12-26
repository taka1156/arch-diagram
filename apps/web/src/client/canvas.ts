// キャンバス：core が組み立てた SVG 文字列を各レイヤーに差し込む。ドラッグ中に部品全体を描き直さないよう、
// ここだけは要素を直接書き換える（CanvasView が要素を渡す）
import {
  FRAME_MIN_H,
  FRAME_MIN_W,
  GRID,
  bounds,
  drawLayers,
  markerDefs,
  nodeBox,
  nodesInFrame as coreNodesInFrame,
  tintDefs,
} from "@arch-diagram/diagram-core";
import type {
  DiagramNode,
  DrawContext,
  FrameNode,
} from "@arch-diagram/diagram-core";
import {
  addEdge,
  edgeById,
  nodeById,
  openInspector,
  renderInspector,
  save,
  select,
  snapV,
  snapshot,
  focusLabel,
  closeExportMenu,
} from "./actions";
import { isElement } from "./dom";
import { iconUrl } from "./icons";
import { S } from "./state";
import { toast } from "./util";

export interface CanvasEls {
  svg: SVGSVGElement;
  defs: SVGDefsElement;
  gridRect: SVGRectElement;
  viewport: SVGGElement;
  frames: SVGGElement;
  edges: SVGGElement;
  nodes: SVGGElement;
  overlay: SVGGElement;
}
let els: CanvasEls | null = null;

/* ---------- 座標 ---------- */
const svgRect = (): DOMRect =>
  els ? els.svg.getBoundingClientRect() : new DOMRect();
export function toWorld(cx: number, cy: number): { x: number; y: number } {
  const r = svgRect();
  return {
    x: (cx - r.left - S.view.x) / S.view.k,
    y: (cy - r.top - S.view.y) / S.view.k,
  };
}
export function centerWorld(): { x: number; y: number } {
  const r = svgRect();
  return toWorld(r.left + r.width / 2, r.top + r.height / 2);
}

/* ---------- 描画（core。画面と書き出しで共通） ---------- */
const drawCtx = (): DrawContext => ({
  export: false,
  hrefOf: iconUrl,
  selectedId: S.sel ? S.sel.id : null,
  pendingId: S.pending,
  hoverId: S.hoverId,
});

export function renderDefs(): void {
  if (!els) {
    return;
  }
  const { view } = S;
  const gs = GRID * view.k;
  const ox = ((view.x % gs) + gs) % gs,
    oy = ((view.y % gs) + gs) % gs;
  els.defs.innerHTML =
    `<pattern id="gridPat" width="${gs}" height="${gs}" patternUnits="userSpaceOnUse" x="${ox}" y="${oy}"><circle class="grid-dot" cx="1" cy="1" r="${view.k > 0.6 ? 1 : 0.7}"/></pattern>` +
    tintDefs(S.settings, "screen") +
    markerDefs(false);
  els.gridRect.style.display = view.k < 0.35 ? "none" : "";
}
export function applyView(): void {
  if (!els) {
    return;
  }
  els.viewport.setAttribute(
    "transform",
    `translate(${S.view.x} ${S.view.y}) scale(${S.view.k})`,
  );
  renderDefs();
  save();
}
export function renderScene(): void {
  if (!els) {
    return;
  }
  const L = drawLayers(S.doc, drawCtx());
  els.frames.innerHTML = L.frames;
  els.edges.innerHTML = L.edges;
  els.nodes.innerHTML = L.nodes;
  renderOverlay();
}
export function renderOverlay(): void {
  if (!els) {
    return;
  }
  let s = "";
  const n = S.sel && S.sel.kind === "node" ? nodeById(S.sel.id) : undefined;
  if (n && n.type !== "frame" && !S.connectMode) {
    const b = nodeBox(n),
      hx = n.x + b.r + 4,
      hy = n.y;
    s += `<g data-handle="1"><circle class="h-conn" cx="${hx}" cy="${hy}" r="${11 / Math.min(S.view.k, 1.4)}"/><path class="h-conn-plus" d="M${hx - 5} ${hy}H${hx + 5}M${hx} ${hy - 5}V${hy + 5}"/></g>`;
  }
  const t = S.tmpLine;
  if (t) {
    s += `<path class="tmp-line" d="M${t.x1} ${t.y1}L${t.x2} ${t.y2}"/>`;
  }
  els.overlay.innerHTML = s;
}

/* ---------- 拡大縮小 ---------- */
export const clampK = (k: number): number => Math.min(3, Math.max(0.2, k));
export function zoomAt(factor: number, cx?: number, cy?: number): void {
  const r = svgRect();
  const px = cx ?? r.left + r.width / 2,
    py = cy ?? r.top + r.height / 2;
  const w = toWorld(px, py);
  S.view.k = clampK(S.view.k * factor);
  S.view.x = px - r.left - w.x * S.view.k;
  S.view.y = py - r.top - w.y * S.view.k;
  applyView();
}
export function fitView(): void {
  const b = bounds(S.doc),
    r = svgRect();
  if (!b || !r.width) {
    S.view = { x: r.width / 2, y: r.height / 2, k: 1 };
    applyView();
    return;
  }
  const pad = 48;
  S.view.k = clampK(
    Math.min(
      1.4,
      (r.width - pad * 2) / Math.max(b.w, 1),
      (r.height - pad * 2) / Math.max(b.h, 1),
    ),
  );
  S.view.x = r.width / 2 - (b.x + b.w / 2) * S.view.k;
  S.view.y = r.height / 2 - (b.y + b.h / 2) * S.view.k;
  applyView();
}

/* ---------- ポインター操作 ---------- */
type Point = { x: number; y: number };
type Act =
  | { type: "pinch"; d0: number; k0: number; w: Point }
  | {
      type: "pan";
      sx: number;
      sy: number;
      ox: number;
      oy: number;
      moved: boolean;
    }
  | { type: "connect"; from: string }
  | {
      type: "resize";
      id: string;
      start: Point;
      ow: number;
      oh: number;
      moved: boolean;
    }
  | {
      type: "move";
      id: string;
      start: Point;
      orig: Array<{ m: DiagramNode; x: number; y: number }>;
      moved: boolean;
      tapConnect: boolean;
      wasSel: boolean;
    }
  | { type: "tap"; wasSel: boolean };

const pointers = new Map<number, Point>();
let act: Act | null = null;
const nodesInFrame = (f: FrameNode): Array<DiagramNode> =>
  coreNodesInFrame(S.doc, f);
/** 枠なら中のノードも一緒に動かす */
export const moveGroup = (n: DiagramNode): Array<DiagramNode> =>
  n.type === "frame" ? [n, ...nodesInFrame(n)] : [n];

function nodeIdAt(cx: number, cy: number): string | null {
  const el = document.elementFromPoint(cx, cy);
  const g = el && el.closest<SVGGElement>("#layerNodes .node");
  return g ? (g.dataset.id ?? null) : null;
}
const twoPointers = (): [Point, Point] => {
  const [p1, p2] = [...pointers.values()];
  return [p1 ?? { x: 0, y: 0 }, p2 ?? { x: 0, y: 0 }];
};

function onPointerDown(ev: PointerEvent): void {
  if (!els) {
    return;
  }
  if (ev.pointerType === "mouse" && ev.button !== 0 && ev.button !== 1) {
    return;
  }
  closeExportMenu();
  try {
    els.svg.setPointerCapture(ev.pointerId);
  } catch {
    // 取れなくても操作は続ける
  }
  pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  if (pointers.size === 2) {
    if (act && act.type === "move" && act.moved) {
      save();
    }
    const [p1, p2] = twoPointers();
    const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
    act = {
      type: "pinch",
      d0: Math.hypot(p1.x - p2.x, p1.y - p2.y),
      k0: S.view.k,
      w: toWorld(mid.x, mid.y),
    };
    S.tmpLine = null;
    renderOverlay();
    return;
  }
  if (pointers.size > 2) {
    return;
  }
  if (!isElement(ev.target)) {
    return;
  }
  const t = ev.target,
    w = toWorld(ev.clientX, ev.clientY);
  if (ev.button === 1) {
    act = {
      type: "pan",
      sx: ev.clientX,
      sy: ev.clientY,
      ox: S.view.x,
      oy: S.view.y,
      moved: true,
    };
    return;
  }
  const handleNode =
    S.sel && t.closest("[data-handle]") ? nodeById(S.sel.id) : undefined;
  if (handleNode) {
    act = { type: "connect", from: handleNode.id };
    S.tmpLine = { x1: handleNode.x, y1: handleNode.y, x2: w.x, y2: w.y };
    renderOverlay();
    return;
  }
  const rz = t.closest("[data-resize]");
  const rzNode = rz
    ? nodeById(rz.closest<SVGGElement>(".frame")?.dataset.id ?? "")
    : undefined;
  if (rzNode && rzNode.type === "frame") {
    act = {
      type: "resize",
      id: rzNode.id,
      start: w,
      ow: rzNode.w,
      oh: rzNode.h,
      moved: false,
    };
    return;
  }
  const ng = t.closest<SVGGElement>(".node, .frame");
  const n = ng ? nodeById(ng.dataset.id ?? "") : undefined;
  if (n) {
    const tapConnect = S.connectMode && n.type !== "frame";
    const wasSel = !!(S.sel && S.sel.id === n.id);
    if (!tapConnect && !wasSel) {
      select({ kind: "node", id: n.id });
    }
    act = {
      type: "move",
      id: n.id,
      start: w,
      orig: moveGroup(n).map((m) => ({ m, x: m.x, y: m.y })),
      moved: false,
      tapConnect,
      wasSel,
    };
    return;
  }
  const eg = t.closest<SVGGElement>(".edge");
  if (eg && eg.dataset.id && edgeById(eg.dataset.id)) {
    const wasSel = !!(S.sel && S.sel.id === eg.dataset.id);
    select({ kind: "edge", id: eg.dataset.id });
    act = { type: "tap", wasSel };
    return;
  }
  act = {
    type: "pan",
    sx: ev.clientX,
    sy: ev.clientY,
    ox: S.view.x,
    oy: S.view.y,
    moved: false,
  };
}

function onPointerMove(ev: PointerEvent): void {
  if (!els || !pointers.has(ev.pointerId)) {
    return;
  }
  pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  if (!act) {
    return;
  }
  if (act.type === "pinch" && pointers.size >= 2) {
    const [p1, p2] = twoPointers();
    const d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
    const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
    const r = svgRect();
    S.view.k = clampK((act.k0 * d) / Math.max(1, act.d0));
    S.view.x = mid.x - r.left - act.w.x * S.view.k;
    S.view.y = mid.y - r.top - act.w.y * S.view.k;
    applyView();
    return;
  }
  const w = toWorld(ev.clientX, ev.clientY);
  if (act.type === "pan") {
    const dx = ev.clientX - act.sx,
      dy = ev.clientY - act.sy;
    if (!act.moved && Math.hypot(dx, dy) < 4) {
      return;
    }
    act.moved = true;
    els.svg.classList.add("panning");
    S.view.x = act.ox + dx;
    S.view.y = act.oy + dy;
    applyView();
  } else if (act.type === "move") {
    const dx = w.x - act.start.x,
      dy = w.y - act.start.y;
    if (!act.moved && Math.hypot(dx, dy) * S.view.k < 5) {
      return;
    }
    if (!act.moved) {
      act.moved = true;
      snapshot();
    }
    const lead = act.orig[0];
    if (!lead) {
      return;
    }
    const sx = snapV(lead.x + dx) - lead.x,
      sy = snapV(lead.y + dy) - lead.y;
    for (const o of act.orig) {
      o.m.x = o.x + sx;
      o.m.y = o.y + sy;
    }
    renderScene();
  } else if (act.type === "resize") {
    const n = nodeById(act.id);
    if (!n || n.type !== "frame") {
      return;
    }
    if (!act.moved) {
      act.moved = true;
      snapshot();
    }
    n.w = Math.max(FRAME_MIN_W, snapV(act.ow + w.x - act.start.x));
    n.h = Math.max(FRAME_MIN_H, snapV(act.oh + w.y - act.start.y));
    renderScene();
  } else if (act.type === "connect") {
    const n = nodeById(act.from);
    if (!n) {
      return;
    }
    S.tmpLine = { x1: n.x, y1: n.y, x2: w.x, y2: w.y };
    const h = nodeIdAt(ev.clientX, ev.clientY);
    const nh = h && h !== act.from ? h : null;
    if (nh !== S.hoverId) {
      S.hoverId = nh;
      renderScene();
    } else {
      renderOverlay();
    }
  }
}

function onPointerEnd(ev: PointerEvent): void {
  if (!els || !pointers.has(ev.pointerId)) {
    return;
  }
  pointers.delete(ev.pointerId);
  els.svg.classList.remove("panning");
  if (!act) {
    return;
  }
  if (act.type === "pinch") {
    if (pointers.size < 2) {
      act = null;
    }
    return;
  }
  const a = act;
  act = null;
  if (a.type === "move") {
    if (a.moved) {
      save();
      renderInspector();
      return;
    }
    if (!a.tapConnect && a.wasSel) {
      openInspector();
    } // 選択中をもう一度タップ → プロパティ
    if (a.tapConnect) {
      if (!S.pending) {
        S.pending = a.id;
        renderScene();
        toast("繋ぎ先をタップ");
      } else if (S.pending !== a.id) {
        const f = S.pending;
        S.pending = null;
        addEdge(f, a.id);
      } else {
        S.pending = null;
        renderScene();
      }
    }
  } else if (a.type === "tap") {
    if (a.wasSel) {
      openInspector();
    }
  } else if (a.type === "resize") {
    if (a.moved) {
      save();
    }
  } else if (a.type === "pan") {
    if (!a.moved) {
      S.pending = null;
      select(null);
    }
  } else {
    // 残りは connect（pinch は上で返している）
    S.tmpLine = null;
    S.hoverId = null;
    const to = nodeIdAt(ev.clientX, ev.clientY);
    if (to && to !== a.from) {
      addEdge(a.from, to);
    } else {
      renderScene();
    }
  }
}

function onDblClick(ev: MouseEvent): void {
  const g = isElement(ev.target)
    ? ev.target.closest<SVGGElement>(".node, .frame, .edge")
    : null;
  if (!g || !g.dataset.id) {
    return;
  }
  select({
    kind: g.classList.contains("edge") ? "edge" : "node",
    id: g.dataset.id,
  });
  focusLabel();
}

function onWheel(ev: WheelEvent): void {
  ev.preventDefault();
  if (ev.ctrlKey || ev.metaKey) {
    zoomAt(
      Math.exp(-ev.deltaY * (ev.deltaMode ? 0.05 : 0.0025)),
      ev.clientX,
      ev.clientY,
    );
  } else {
    const m = ev.deltaMode ? 16 : 1;
    S.view.x -= ev.deltaX * m;
    S.view.y -= ev.deltaY * m;
    applyView();
  }
}

/** CanvasView が要素を渡す。操作のイベントもここで付ける（wheel は preventDefault のため passive: false） */
export function attachCanvas(next: CanvasEls): () => void {
  els = next;
  const svg = next.svg;
  svg.addEventListener("pointerdown", onPointerDown);
  svg.addEventListener("pointermove", onPointerMove);
  svg.addEventListener("pointerup", onPointerEnd);
  svg.addEventListener("pointercancel", onPointerEnd);
  svg.addEventListener("dblclick", onDblClick);
  svg.addEventListener("wheel", onWheel, { passive: false });
  return () => {
    svg.removeEventListener("pointerdown", onPointerDown);
    svg.removeEventListener("pointermove", onPointerMove);
    svg.removeEventListener("pointerup", onPointerEnd);
    svg.removeEventListener("pointercancel", onPointerEnd);
    svg.removeEventListener("dblclick", onDblClick);
    svg.removeEventListener("wheel", onWheel);
    if (els === next) {
      els = null;
    }
  };
}
