// @vitest-environment happy-dom
// 図の編集（追加・削除・複製・接続）と、元に戻す・保存
import { FRAME_COLORS } from "@arch-diagram/diagram-core";
import type { DiagramNode, IconNode } from "@arch-diagram/diagram-core";
import {
  afterEach,
  assert,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { fresh } from "./fixtures/fresh";
import type { Mods } from "./fixtures/fresh";

let m: Mods;
const icon = (
  id: string,
  x: number,
  y: number,
  extra: Partial<IconNode> = {},
): DiagramNode => ({
  id,
  type: "icon",
  icon: "workers",
  label: "W",
  x,
  y,
  ...extra,
});
const frame = (
  id: string,
  x: number,
  y: number,
  w = 320,
  h = 192,
): DiagramNode => ({
  id,
  type: "frame",
  label: "",
  x,
  y,
  w,
  h,
});
const edge = (id: string, from: string, to: string) => ({ id, from, to });
const ids = () => m.S.doc.nodes.map((n) => n.id);
const edgeIds = () => m.S.doc.edges.map((e) => e.id);

beforeEach(async () => {
  m = await fresh();
  vi.stubGlobal("confirm", () => true);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("actions: 取り出し", () => {
  it("uid は乱数と時刻から作り、呼ぶたびに変わる", () => {
    vi.spyOn(Date, "now").mockReturnValue(1_700_000_000_000);
    const r = vi.spyOn(Math, "random");
    r.mockReturnValueOnce(0.25).mockReturnValueOnce(0.5);
    const a = m.actions.uid(),
      b = m.actions.uid();
    expect(a).not.toBe(b);
    expect(a.endsWith((1_700_000_000_000).toString(36).slice(-3))).toBe(true);
  });
  it("snapV：グリッド吸着が有効なら 16 の倍数、無効なら整数に丸める", () => {
    expect(m.actions.snapV(23)).toBe(16);
    m.S.settings.snap = false;
    expect(m.actions.snapV(23.4)).toBe(23);
  });
  it("selectedNode / selectedEdge は選択の種類が合うときだけ返す", () => {
    m.S.doc = { nodes: [icon("a", 0, 0)], edges: [edge("e", "a", "a")] };
    expect(m.actions.selectedNode()).toBeUndefined();
    m.S.sel = { kind: "node", id: "a" };
    expect(m.actions.selectedNode()?.id).toBe("a");
    expect(m.actions.selectedEdge()).toBeUndefined();
    m.S.sel = { kind: "edge", id: "e" };
    expect(m.actions.selectedEdge()?.id).toBe("e");
    expect(m.actions.selectedNode()).toBeUndefined();
  });
});

describe("actions: 元に戻す", () => {
  it("snapshot：直前と同じ図は積まず、やり直しは捨てる", () => {
    m.S.redoStack.push({ nodes: [], edges: [] });
    m.actions.snapshot();
    m.actions.snapshot();
    expect(m.S.undoStack).toHaveLength(1);
    expect(m.S.redoStack).toEqual([]);
  });
  it("snapshot：120 件を超えたら古いものから捨てる（境界値）", () => {
    for (let i = 0; i < 120; i++) {
      m.S.doc = { nodes: [icon(`n${i}`, 0, 0)], edges: [] };
      m.actions.snapshot();
    }
    expect(m.S.undoStack).toHaveLength(120);
    m.S.doc = { nodes: [icon("last", 0, 0)], edges: [] };
    m.actions.snapshot();
    expect(m.S.undoStack).toHaveLength(120);
    expect(m.S.undoStack[0]?.nodes[0]?.id).toBe("n1");
  });
  it("積まれていなければ undo / redo は何もしない", () => {
    m.S.doc = { nodes: [icon("a", 0, 0)], edges: [] };
    m.actions.undo();
    m.actions.redo();
    expect(ids()).toEqual(["a"]);
  });
  it("undo で消えた要素の選択は外し、残っている要素の選択は保つ。接続の始点は外す", () => {
    m.S.doc = { nodes: [icon("a", 0, 0)], edges: [] };
    m.actions.snapshot();
    m.S.doc.nodes.push(icon("b", 160, 0));
    m.S.sel = { kind: "node", id: "b" };
    m.S.pending = "a";
    m.actions.undo();
    expect(ids()).toEqual(["a"]);
    expect(m.S.sel).toBeNull();
    expect(m.S.pending).toBeNull();

    m.S.sel = { kind: "node", id: "a" };
    m.actions.redo();
    expect(ids()).toEqual(["a", "b"]);
    expect(m.S.sel).toEqual({ kind: "node", id: "a" });
  });
  it("undo で消えた線の選択も外す", () => {
    m.S.doc = { nodes: [icon("a", 0, 0), icon("b", 160, 0)], edges: [] };
    m.actions.snapshot();
    m.S.doc.edges.push(edge("e", "a", "b"));
    m.S.sel = { kind: "edge", id: "e" };
    m.actions.undo();
    expect(m.S.sel).toBeNull();
  });
  it("save は 300ms 後に v・doc・settings・view を保存する", () => {
    vi.useFakeTimers();
    // 前のテストが実時間で予約した保存が、準備のあとに書き込んでいることがあるので消してから見る
    localStorage.clear();
    m.S.doc = { nodes: [icon("a", 0, 0)], edges: [] };
    m.actions.save();
    vi.advanceTimersByTime(299);
    expect(localStorage.getItem(m.actions.STORAGE_KEY)).toBeNull();
    vi.advanceTimersByTime(1);
    expect(JSON.parse(localStorage.getItem(m.actions.STORAGE_KEY)!)).toEqual({
      v: 1,
      doc: m.S.doc,
      settings: m.S.settings,
      view: m.S.view,
    });
  });
});

describe("actions: 選択とパネル", () => {
  it("狭い画面で選択を外すとプロパティ欄を閉じる。広い画面では閉じない", () => {
    m.S.inspectorClosed = false;
    m.actions.select(null);
    expect(m.S.inspectorClosed).toBe(false);
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    m.actions.select({ kind: "node", id: "a" });
    expect(m.S.inspectorClosed).toBe(false);
    m.actions.select(null);
    expect(m.S.inspectorClosed).toBe(true);
    expect(m.S.sel).toBeNull();
  });
  it("openInspector / setInspectorClosed", () => {
    m.actions.openInspector();
    expect(m.S.inspectorClosed).toBe(false);
    m.actions.setInspectorClosed(true);
    expect(m.S.inspectorClosed).toBe(true);
  });
  it("focusLabel はプロパティ欄を開き、30ms 後にラベル欄があれば選択する", () => {
    vi.useFakeTimers();
    m.actions.focusLabel();
    expect(m.S.inspectorClosed).toBe(false);
    expect(() => vi.advanceTimersByTime(30)).not.toThrow();

    const ta = document.createElement("textarea");
    ta.id = "fLabel";
    document.body.append(ta);
    const sel = vi.spyOn(ta, "select");
    m.actions.focusLabel();
    vi.advanceTimersByTime(30);
    expect(document.activeElement).toBe(ta);
    expect(sel).toHaveBeenCalled();
  });
  it("書き出しメニュー：渡されていれば閉じ、無ければ何もしない", () => {
    expect(() => m.actions.closeExportMenu()).not.toThrow();
    const d = document.createElement("details");
    d.open = true;
    m.actions.setExportMenu(d);
    m.actions.closeExportMenu();
    expect(d.open).toBe(false);
  });
});

describe("actions: 追加", () => {
  it("カタログに無いアイコンは追加しない", () => {
    m.actions.addIconNode("nope");
    expect(m.S.doc.nodes).toEqual([]);
    expect(m.S.undoStack).toEqual([]);
  });
  it("位置を指定したらグリッドに丸めて置き、知らせない", () => {
    m.actions.addIconNode("workers", { x: 23, y: 41 });
    expect(m.S.doc.nodes[0]).toMatchObject({
      type: "icon",
      icon: "workers",
      label: "Workers",
      x: 16,
      y: 48,
    });
    expect(m.S.sel).toEqual({ kind: "node", id: m.S.doc.nodes[0].id });
    expect(m.S.toast.show).toBe(false);
  });
  it("位置が無ければ中央から空いている場所を探し（枠は無視）、知らせる", () => {
    m.S.doc = { nodes: [icon("a", 0, 0), frame("f", 96, 0)], edges: [] };
    m.actions.addIconNode("workers");
    expect(m.S.doc.nodes[2]).toMatchObject({ x: 96, y: 0 });
    expect(m.S.toast.msg).toBe("Workers を追加しました");
  });
  it("空いている場所が無ければ中央に置く", () => {
    const nodes: Array<DiagramNode> = [];
    for (let i = 0; i < 600; i++) {
      nodes.push(icon(`n${i}`, (i % 6) * 96, Math.floor(i / 6) * 112));
    }
    m.S.doc = { nodes, edges: [] };
    m.actions.addIconNode("workers");
    expect(m.S.doc.nodes[600]).toMatchObject({ x: 0, y: 0 });
  });
  it("新しく置く大きさが「中」以外なら size を持たせる", () => {
    m.S.settings.iconSize = "l";
    m.actions.addIconNode("workers", { x: 0, y: 0 });
    m.S.settings.iconSize = "m";
    m.actions.addIconNode("workers", { x: 160, y: 0 });
    expect(m.S.doc.nodes[0]).toMatchObject({ size: "l" });
    expect(m.S.doc.nodes[1]).not.toHaveProperty("size");
  });
  it("addText はテキストを置いてラベル欄を開く", () => {
    m.actions.addText();
    expect(m.S.doc.nodes[0]).toMatchObject({
      type: "text",
      label: "テキスト",
      size: "m",
      x: 0,
      y: 0,
    });
    expect(m.S.inspectorClosed).toBe(false);
  });
  it("addFrame は中央を囲む塗りつきの枠", () => {
    m.actions.addFrame();
    expect(m.S.doc.nodes[0]).toMatchObject({
      type: "frame",
      label: "グループ",
      color: FRAME_COLORS[1],
      fill: true,
      x: -176,
      y: -112,
      w: 352,
      h: 240,
    });
  });
});

describe("actions: 線", () => {
  beforeEach(() => {
    m.S.doc = { nodes: [icon("a", 0, 0), icon("b", 160, 0)], edges: [] };
  });
  it("同じノードどうしは繋がない", () => {
    m.actions.addEdge("a", "a");
    expect(m.S.doc.edges).toEqual([]);
  });
  it("同じ向きの線がすでにあれば繋がずに知らせる", () => {
    m.S.doc.edges.push(edge("e", "a", "b"));
    m.actions.addEdge("a", "b");
    expect(edgeIds()).toEqual(["e"]);
    expect(m.S.undoStack).toEqual([]);
    expect(m.S.toast.msg).toBe("すでに繋がっています");
  });
  it("逆向きなら繋ぎ、既定の見た目で選択する", () => {
    m.S.doc.edges.push(edge("e", "a", "b"));
    m.actions.addEdge("b", "a");
    expect(m.S.doc.edges[1]).toMatchObject({
      from: "b",
      to: "a",
      label: "",
      style: "solid",
      arrow: "end",
      route: "straight",
    });
    expect(m.S.sel).toEqual({ kind: "edge", id: m.S.doc.edges[1].id });
  });
  it("setConnectMode は接続の始点を外す。connectFrom は始点を決めて知らせる", () => {
    m.S.pending = "a";
    m.actions.setConnectMode(true);
    expect(m.S).toMatchObject({ connectMode: true, pending: null });
    m.actions.setConnectMode(false);
    m.actions.connectFrom("b");
    expect(m.S).toMatchObject({ connectMode: true, pending: "b" });
    expect(m.S.toast.msg).toBe("繋ぎ先をタップ");
  });
});

describe("actions: 削除・複製・全消し", () => {
  beforeEach(() => {
    m.S.doc = {
      nodes: [icon("a", 0, 0), icon("b", 160, 0), icon("c", 320, 0)],
      edges: [edge("ab", "a", "b"), edge("bc", "b", "c")],
    };
  });
  it("何も選んでいなければ削除しない", () => {
    m.actions.deleteSelection();
    expect(ids()).toEqual(["a", "b", "c"]);
    expect(m.S.undoStack).toEqual([]);
  });
  it("ノードを消すと繋がった線も消し、接続の始点なら外す", () => {
    m.S.sel = { kind: "node", id: "a" };
    m.S.pending = "a";
    m.actions.deleteSelection();
    expect(ids()).toEqual(["b", "c"]);
    expect(edgeIds()).toEqual(["bc"]);
    expect(m.S.pending).toBeNull();
    expect(m.S.sel).toBeNull();
  });
  it("線を消してもノードは残り、別の接続の始点は保つ", () => {
    m.S.sel = { kind: "edge", id: "ab" };
    m.S.pending = "c";
    m.actions.deleteSelection();
    expect(ids()).toEqual(["a", "b", "c"]);
    expect(edgeIds()).toEqual(["bc"]);
    expect(m.S.pending).toBe("c");
  });
  it("複製はノードを選んでいるときだけ。32px ずらした別のノードを選ぶ", () => {
    m.actions.duplicateSelection();
    m.S.sel = { kind: "edge", id: "ab" };
    m.actions.duplicateSelection();
    expect(ids()).toHaveLength(3);

    m.S.sel = { kind: "node", id: "b" };
    m.actions.duplicateSelection();
    const c = m.S.doc.nodes[3];
    expect(c).toMatchObject({ type: "icon", icon: "workers", x: 192, y: 32 });
    expect(c.id).not.toBe("b");
    expect(m.S.sel).toEqual({ kind: "node", id: c.id });
  });
  it("全消し：空なら確認しない。キャンセルなら消さない。OK なら消して元に戻せる", () => {
    const ask = vi.fn(() => false);
    vi.stubGlobal("confirm", ask);
    m.actions.clearAll();
    expect(ids()).toHaveLength(3);
    ask.mockReturnValue(true);
    m.S.sel = { kind: "node", id: "a" };
    m.S.pending = "b";
    m.actions.clearAll();
    expect(m.S.doc).toEqual({ nodes: [], edges: [] });
    expect(m.S.sel).toBeNull();
    expect(m.S.pending).toBeNull();
    expect(m.S.undoStack).toHaveLength(1);
    ask.mockClear();
    m.actions.clearAll();
    expect(ask).not.toHaveBeenCalled();
  });
});

describe("actions: 設定", () => {
  it("アイコンが無ければ大きさを適用せずに知らせる", () => {
    m.S.doc = { nodes: [frame("f", 0, 0)], edges: [] };
    m.actions.applyIconSizeToAll();
    expect(m.S.undoStack).toEqual([]);
    expect(m.S.toast.msg).toBe("アイコンがありません");
  });
  const sizes: Array<[string, string, Record<string, unknown>, string]> = [
    ["「中」は size を消す", "m", {}, "中"],
    ["「特大」は size を付ける", "xl", { size: "xl" }, "特大"],
    ["未設定は「中」", "", {}, "中"],
    ["不明な値はそのまま", "zz", { size: "zz" }, "zz"],
  ];
  it.each(sizes)("applyIconSizeToAll：%s", (_, v, expected, label) => {
    m.S.doc = {
      nodes: [icon("a", 0, 0, { size: "l" }), frame("f", 0, 0)],
      edges: [],
    };
    // 型に無い値も入れて確かめる
    Reflect.set(m.S.settings, "iconSize", v);
    m.actions.applyIconSizeToAll();
    const n = m.S.doc.nodes[0];
    assert(n?.type === "icon");
    const { size } = n;
    expect(size === undefined ? {} : { size }).toEqual(expected);
    expect(m.S.doc.nodes[1]).not.toHaveProperty("size");
    expect(m.S.toast.msg).toBe(`すべてのアイコンを「${label}」にしました`);
  });
  it("applySettings はパレットの色（CSS 変数）を設定に合わせる", () => {
    m.S.settings.iconColor = "#123456";
    m.actions.applySettings();
    expect(document.documentElement.style.getPropertyValue("--cf-color")).toBe(
      "#123456",
    );
  });
});
