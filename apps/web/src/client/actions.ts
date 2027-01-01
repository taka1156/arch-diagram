// 図の編集（追加・削除・複製・接続）と、元に戻す・保存
import { FRAME_COLORS, GRID } from "@arch-diagram/diagram-core";
import type {
  DiagramDoc,
  DiagramEdge,
  DiagramNode,
  FrameNode,
  IconNode,
  IconSize,
  TextNode,
} from "@arch-diagram/diagram-core";
import { centerWorld, renderDefs, renderScene } from "./canvas";
import { isTextField } from "./dom";
import { applyPaletteColors, iconOf } from "./icons";
import { S, notify } from "./state";
import type { Selection } from "./state";
import { debounce, isNarrow, lsSet, toast } from "./util";

export const STORAGE_KEY = "webtools:cf_diagram";
// アイコンの大きさ（倍率）。n.size が無いものは「中」
export const ICON_SIZE_OPTS: Array<[IconSize, string]> = [
  ["s", "小"],
  ["m", "中"],
  ["l", "大"],
  ["xl", "特大"],
];

export const uid = (): string =>
  Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
export const nodeById = (id: string): DiagramNode | undefined =>
  S.doc.nodes.find((n) => n.id === id);
export const edgeById = (id: string): DiagramEdge | undefined =>
  S.doc.edges.find((e) => e.id === id);
export const snapV = (v: number): number =>
  S.settings.snap ? Math.round(v / GRID) * GRID : Math.round(v);
export const selectedNode = (): DiagramNode | undefined =>
  S.sel && S.sel.kind === "node" ? nodeById(S.sel.id) : undefined;
export const selectedEdge = (): DiagramEdge | undefined =>
  S.sel && S.sel.kind === "edge" ? edgeById(S.sel.id) : undefined;

/* ---------- 画面の更新 ---------- */
export const renderInspector = (): void => notify("inspector");
export const updateUndoButtons = (): void => notify("history");
export function renderAll(): void {
  renderDefs();
  renderScene();
  renderInspector();
  updateUndoButtons();
}

/* ---------- 元に戻す・保存 ---------- */
export function snapshot(): void {
  const last = S.undoStack.at(-1);
  if (last === undefined || JSON.stringify(last) !== JSON.stringify(S.doc)) {
    S.undoStack.push(structuredClone(S.doc));
  }
  if (S.undoStack.length > 120) {
    S.undoStack.shift();
  }
  S.redoStack.length = 0;
  updateUndoButtons();
}
function restore(from: Array<DiagramDoc>, to: Array<DiagramDoc>): void {
  const prev = from.pop();
  if (prev === undefined) {
    return;
  }
  to.push(structuredClone(S.doc));
  S.doc = prev;
  if (
    S.sel &&
    !(S.sel.kind === "node" ? nodeById(S.sel.id) : edgeById(S.sel.id))
  ) {
    S.sel = null;
  }
  S.pending = null;
  renderAll();
  save();
}
export const undo = (): void => restore(S.undoStack, S.redoStack);
export const redo = (): void => restore(S.redoStack, S.undoStack);

export const save = debounce(
  () =>
    lsSet(
      STORAGE_KEY,
      JSON.stringify({ v: 1, doc: S.doc, settings: S.settings, view: S.view }),
    ),
  300,
);

/* ---------- 選択・パネル ---------- */
export function select(s: Selection | null): void {
  S.sel = s;
  if (!s && isNarrow()) {
    S.inspectorClosed = true;
    notify("panel");
  }
  renderScene();
  renderInspector();
}
export function openInspector(): void {
  S.inspectorClosed = false;
  notify("panel");
}
export function setInspectorClosed(closed: boolean): void {
  S.inspectorClosed = closed;
  notify("panel");
}
export function focusLabel(): void {
  openInspector();
  setTimeout(() => {
    const el = document.getElementById("fLabel");
    if (isTextField(el)) {
      el.focus();
      el.select();
    }
  }, 30);
}

/** 書き出しメニュー（mk-dropdown）。Toolbar が要素を渡す */
type ExportMenu = { open: boolean };
let exportMenu: ExportMenu | null = null;
export const setExportMenu = (el: ExportMenu | null): void => {
  exportMenu = el;
};
export function closeExportMenu(): void {
  if (exportMenu) {
    exportMenu.open = false;
  }
}

/* ---------- 追加・編集 ---------- */
const busy = (x: number, y: number) =>
  S.doc.nodes.some(
    (n) =>
      n.type !== "frame" && Math.abs(n.x - x) < 88 && Math.abs(n.y - y) < 88,
  );
// 中央付近から、空いている場所を格子状に探す（横 6 個 → 次の行）
function freeSpot(p: { x: number; y: number }): { x: number; y: number } {
  const sx = GRID * 6,
    sy = GRID * 7;
  for (let i = 0; i < 600; i++) {
    const x = p.x + (i % 6) * sx,
      y = p.y + Math.floor(i / 6) * sy;
    if (!busy(x, y)) {
      return { x: snapV(x), y: snapV(y) };
    }
  }
  return { x: snapV(p.x), y: snapV(p.y) };
}
export function addIconNode(icon: string, at?: { x: number; y: number }): void {
  const ic = iconOf(icon);
  if (!ic) {
    return;
  }
  snapshot();
  const p = at ? { x: snapV(at.x), y: snapV(at.y) } : freeSpot(centerWorld());
  const n: IconNode = {
    id: uid(),
    type: "icon",
    icon,
    label: ic.label,
    x: p.x,
    y: p.y,
  };
  if (S.settings.iconSize && S.settings.iconSize !== "m") {
    n.size = S.settings.iconSize;
  }
  S.doc.nodes.push(n);
  select({ kind: "node", id: n.id });
  save();
  if (!at) {
    toast(ic.label + " を追加しました");
  }
}
export function addText(): void {
  snapshot();
  const p = freeSpot(centerWorld());
  const n: TextNode = {
    id: uid(),
    type: "text",
    label: "テキスト",
    size: "m",
    x: p.x,
    y: p.y,
  };
  S.doc.nodes.push(n);
  select({ kind: "node", id: n.id });
  save();
  focusLabel();
}
export function addFrame(): void {
  snapshot();
  const c = centerWorld();
  const n: FrameNode = {
    id: uid(),
    type: "frame",
    label: "グループ",
    color: FRAME_COLORS[1],
    fill: true,
    x: snapV(c.x - 176),
    y: snapV(c.y - 120),
    w: 352,
    h: 240,
  };
  S.doc.nodes.push(n);
  select({ kind: "node", id: n.id });
  save();
}
export function addEdge(from: string, to: string): void {
  if (from === to) {
    return;
  }
  if (S.doc.edges.some((e) => e.from === from && e.to === to)) {
    toast("すでに繋がっています");
    return;
  }
  snapshot();
  const e: DiagramEdge = {
    id: uid(),
    from,
    to,
    label: "",
    style: "solid",
    arrow: "end",
    route: "straight",
  };
  S.doc.edges.push(e);
  select({ kind: "edge", id: e.id });
  save();
}
export function deleteSelection(): void {
  const sel = S.sel;
  if (!sel) {
    return;
  }
  snapshot();
  if (sel.kind === "node") {
    S.doc.nodes = S.doc.nodes.filter((n) => n.id !== sel.id);
    S.doc.edges = S.doc.edges.filter(
      (e) => e.from !== sel.id && e.to !== sel.id,
    );
  } else {
    S.doc.edges = S.doc.edges.filter((e) => e.id !== sel.id);
  }
  if (S.pending === sel.id) {
    S.pending = null;
  }
  S.sel = null;
  renderAll();
  save();
}
export function duplicateSelection(): void {
  const n = selectedNode();
  if (!n) {
    return;
  }
  snapshot();
  const c: DiagramNode = {
    ...structuredClone(n),
    id: uid(),
    x: n.x + GRID * 2,
    y: n.y + GRID * 2,
  };
  S.doc.nodes.push(c);
  select({ kind: "node", id: c.id });
  save();
}
export function setConnectMode(on: boolean): void {
  S.connectMode = on;
  S.pending = null;
  notify("mode");
  renderScene();
}
/** 「🔗 ここから繋ぐ」：接続モードにして、選んでいるノードを始点にする */
export function connectFrom(id: string): void {
  setConnectMode(true);
  S.pending = id;
  renderScene();
  toast("繋ぎ先をタップ");
}

/** 色などの設定を変えたあと */
export function applySettings(): void {
  applyPaletteColors();
  renderDefs();
  save();
}

/** 新しく置く大きさを、今あるアイコンすべてに適用する */
export function applyIconSizeToAll(): void {
  const icons = S.doc.nodes.filter((m): m is IconNode => m.type === "icon");
  if (!icons.length) {
    toast("アイコンがありません");
    return;
  }
  snapshot();
  const v = S.settings.iconSize || "m";
  for (const m of icons) {
    if (v === "m") {
      delete m.size;
    } else {
      m.size = v;
    }
  }
  renderScene();
  save();
  toast(
    "すべてのアイコンを「" +
      (ICON_SIZE_OPTS.find((o) => o[0] === v)?.[1] ?? v) +
      "」にしました",
  );
}

export function clearAll(): void {
  if (!S.doc.nodes.length) {
    return;
  }
  if (!confirm("図をすべて消しますか？（元に戻すで復元できます）")) {
    return;
  }
  snapshot();
  S.doc = { nodes: [], edges: [] };
  S.sel = null;
  S.pending = null;
  renderAll();
  save();
}
