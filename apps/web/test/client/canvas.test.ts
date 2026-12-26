import type { DiagramDoc } from "@arch-diagram/diagram-core";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
// @vitest-environment happy-dom
// キャンバス：座標の変換・拡大縮小・描画の差し込みと、ポインター操作（選択・移動・接続・リサイズ・パン・ピンチ）
import type { CanvasEls } from "../../src/client/canvas";
import { canvasEls } from "./fixtures/canvas";
import { fresh } from "./fixtures/fresh";
import type { Mods } from "./fixtures/fresh";

let m: Mods;
let els: CanvasEls;
let detach: () => void;
const icon = (id: string, x: number, y: number) => ({
  id,
  type: "icon" as const,
  icon: "workers",
  label: "",
  x,
  y,
});
const frame = (id: string, x: number, y: number, w = 320, h = 192) => ({
  id,
  type: "frame" as const,
  label: "",
  x,
  y,
  w,
  h,
});
const node = (id: string) => m.S.doc.nodes.find((n) => n.id === id)!;
/** 描かれた要素 */
const $ = (sel: string) => {
  const el = els.svg.querySelector(sel);
  if (!el) {
    throw new Error("見つからない: " + sel);
  }
  return el;
};
const card = (id: string) => $(`#layerNodes .node[data-id="${id}"] .n-card`);
function ptr(
  target: Element,
  type: string,
  x: number,
  y: number,
  o: PointerEventInit = {},
) {
  const ev = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: 1,
    pointerType: "touch",
    clientX: x,
    clientY: y,
    ...o,
  });
  target.dispatchEvent(ev);
  return ev;
}
/** 押した要素は描き直しで外れることがある。ブラウザでは svg がポインターを捕まえているので、離すのは svg に送る */
const tap = (target: Element, x = 0, y = 0, o: PointerEventInit = {}) => {
  ptr(target, "pointerdown", x, y, o);
  ptr(els.svg, "pointerup", x, y, o);
};
/** happy-dom の WheelEvent は ctrlKey・metaKey・clientX・clientY を初期値から受け取らないので、あとから入れる */
function wheel(init: WheelEventInit) {
  const ev = new WheelEvent("wheel", {
    bubbles: true,
    cancelable: true,
    ...init,
  });
  for (const k of ["ctrlKey", "metaKey", "clientX", "clientY"] as const) {
    Object.defineProperty(ev, k, {
      value: init[k] ?? (k.endsWith("Key") ? false : 0),
    });
  }
  els.svg.dispatchEvent(ev);
  return ev;
}
const setDoc = (doc: Partial<DiagramDoc>) => {
  m.S.doc = { nodes: [], edges: [], ...doc };
  m.canvas.renderScene();
};

beforeEach(async () => {
  m = await fresh();
  vi.stubGlobal("confirm", () => true);
  els = canvasEls();
  detach = m.canvas.attachCanvas(els);
});
afterEach(() => {
  detach();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("canvas: 座標と拡大縮小", () => {
  const ks: Array<[number, number]> = [
    [0.1, 0.2],
    [0.2, 0.2],
    [1, 1],
    [3, 3],
    [4, 3],
  ];
  it.each(ks)("clampK(%s) は %s（0.2〜3）", (k, expected) => {
    expect(m.canvas.clampK(k)).toBe(expected);
  });
  it("toWorld はキャンバスの位置と表示位置・倍率を引いて割る。centerWorld はキャンバスの中央", () => {
    detach();
    els = canvasEls({ left: 5, top: 7, width: 800, height: 600 });
    detach = m.canvas.attachCanvas(els);
    m.S.view = { x: 10, y: 20, k: 2 };
    expect(m.canvas.toWorld(35, 47)).toEqual({ x: 10, y: 10 });
    expect(m.canvas.centerWorld()).toEqual({ x: 195, y: 140 });
  });
  it("キャンバスが無いときは原点の大きさ 0 として計算し、描画は何もしない", () => {
    detach();
    expect(m.canvas.toWorld(10, 10)).toEqual({ x: 10, y: 10 });
    m.S.doc = { nodes: [icon("a", 0, 0)], edges: [] };
    m.S.tmpLine = { x1: 0, y1: 0, x2: 1, y2: 1 };
    expect(() => {
      m.canvas.renderScene();
      m.canvas.renderDefs();
      m.canvas.renderOverlay();
      m.canvas.applyView();
    }).not.toThrow();
    expect(els.overlay.innerHTML).toBe("");
    expect(els.nodes.innerHTML).toBe("");
  });
  it("moveGroup：枠なら中のノードも、それ以外はそのノードだけ", () => {
    setDoc({
      nodes: [frame("f", 0, 0), icon("in", 160, 96), icon("out", 480, 96)],
    });
    expect(m.canvas.moveGroup(node("f")).map((n) => n.id)).toEqual(["f", "in"]);
    expect(m.canvas.moveGroup(node("in")).map((n) => n.id)).toEqual(["in"]);
  });
  it("zoomAt：指定した点（省略時は中央）の下の位置を保って拡大し、倍率は 3 まで", () => {
    m.canvas.zoomAt(2, 100, 100);
    expect(m.S.view).toEqual({ x: -100, y: -100, k: 2 });
    m.S.view = { x: 0, y: 0, k: 1 };
    m.canvas.zoomAt(2);
    expect(m.S.view).toEqual({ x: -400, y: -300, k: 2 });
    m.canvas.zoomAt(10);
    expect(m.S.view.k).toBe(3);
  });
  it("fitView：空の図は中央に等倍。図があれば余白 48px で収め、倍率は 1.4 まで", () => {
    m.canvas.fitView();
    expect(m.S.view).toEqual({ x: 400, y: 300, k: 1 });
    setDoc({ nodes: [icon("a", 0, 0)] });
    m.canvas.fitView();
    // 範囲 x:-36〜36, y:-36〜34。中心 (0, -1)
    expect(m.S.view.k).toBe(1.4);
    expect(m.S.view.x).toBeCloseTo(400);
    expect(m.S.view.y).toBeCloseTo(301.4);
    setDoc({ nodes: [frame("f", 0, 0, 3200, 96)] });
    m.canvas.fitView();
    expect(m.S.view.k).toBeCloseTo(704 / 3200);
  });
  it("fitView：キャンバスの幅が 0 なら等倍", () => {
    detach();
    els = canvasEls({ left: 0, top: 0, width: 0, height: 0 });
    detach = m.canvas.attachCanvas(els);
    setDoc({ nodes: [icon("a", 0, 0)] });
    m.canvas.fitView();
    expect(m.S.view).toEqual({ x: 0, y: 0, k: 1 });
  });
  it("applyView は表示位置を viewport の transform に入れる", () => {
    m.S.view = { x: 10, y: 20, k: 2 };
    m.canvas.applyView();
    expect(els.viewport.getAttribute("transform")).toBe(
      "translate(10 20) scale(2)",
    );
  });
});

describe("canvas: 描画", () => {
  const grid: Array<[string, { x: number; k: number }, Array<string>, string]> =
    [
      [
        "等倍は点の半径 1",
        { x: 0, k: 1 },
        ['width="16"', 'r="1"', 'x="0"'],
        "",
      ],
      [
        "倍率 0.6 以下は点の半径 0.7（境界値）",
        { x: 0, k: 0.6 },
        ['r="0.7"'],
        "",
      ],
      ["負の表示位置でも格子のずれは 0 以上", { x: -5, k: 1 }, ['x="11"'], ""],
      ["倍率 0.35 ちょうどは格子を出す（境界値）", { x: 0, k: 0.35 }, [], ""],
      ["倍率 0.35 未満は格子を消す", { x: 0, k: 0.34 }, [], "none"],
    ];
  it.each(grid)("renderDefs：%s", (_, v, has, display) => {
    m.S.view = { x: v.x, y: 0, k: v.k };
    m.canvas.renderDefs();
    for (const x of has) {
      expect(els.defs.innerHTML).toContain(x);
    }
    expect(els.defs.innerHTML).toContain('id="tint-cf"');
    expect(els.gridRect.style.display).toBe(display);
  });
  it("renderScene は枠・線・ノードを各レイヤーに描く", () => {
    setDoc({
      nodes: [frame("f", -64, -64), icon("a", 0, 0), icon("b", 160, 0)],
      edges: [{ id: "e", from: "a", to: "b" }],
    });
    expect(els.frames.querySelectorAll(".frame")).toHaveLength(1);
    expect(els.edges.querySelectorAll(".edge")).toHaveLength(1);
    expect(els.nodes.querySelectorAll(".node")).toHaveLength(2);
  });
  it("renderOverlay：選んだノード（枠以外）の右に接続のつまみ。接続モードでは出さない", () => {
    setDoc({ nodes: [frame("f", -64, -64), icon("a", 0, 0)] });
    m.S.sel = { kind: "node", id: "a" };
    m.canvas.renderOverlay();
    expect(els.overlay.querySelector(".h-conn")?.getAttribute("cx")).toBe("40");
    m.S.view.k = 2;
    m.canvas.renderOverlay();
    expect(
      Number(els.overlay.querySelector(".h-conn")?.getAttribute("r")),
    ).toBeCloseTo(11 / 1.4);
    m.S.connectMode = true;
    m.canvas.renderOverlay();
    expect(els.overlay.innerHTML).toBe("");
    m.S.connectMode = false;
    m.S.sel = { kind: "node", id: "f" };
    m.canvas.renderOverlay();
    expect(els.overlay.innerHTML).toBe("");
  });
  it("renderOverlay：線を引いている途中の仮の線", () => {
    m.S.tmpLine = { x1: 0, y1: 0, x2: 10, y2: 20 };
    m.canvas.renderOverlay();
    expect(els.overlay.innerHTML).toBe(
      '<path class="tmp-line" d="M0 0L10 20"></path>',
    );
  });
  it("別のキャンバスに付け替えたあとに古い方を外しても、新しい方に描き続ける", () => {
    const next = canvasEls();
    const detachNext = m.canvas.attachCanvas(next);
    detach();
    setDoc({ nodes: [icon("a", 0, 0)] });
    expect(next.nodes.querySelectorAll(".node")).toHaveLength(1);
    detachNext();
    detach = () => {};
  });
});

describe("canvas: ノードの選択と移動", () => {
  beforeEach(() => {
    setDoc({
      nodes: [
        frame("f", -64, -64),
        icon("a", 0, 0),
        icon("b", 160, 0),
        icon("c", 480, 480),
      ],
    });
  });
  it("マウスの右ボタンでは何もしない", () => {
    tap(card("a"), 0, 0, { pointerType: "mouse", button: 2 });
    expect(m.S.sel).toBeNull();
  });
  it("タップで選び、選んだものをもう一度タップするとプロパティ欄を開く", () => {
    tap(card("a"));
    expect(m.S.sel).toEqual({ kind: "node", id: "a" });
    expect(m.S.inspectorClosed).toBe(true);
    tap(card("a"));
    expect(m.S.inspectorClosed).toBe(false);
  });
  it("5px 未満の動きは移動にしない。それ以上はグリッドに吸着して動かし、元に戻せる", () => {
    ptr(card("c"), "pointerdown", 480, 480);
    ptr(els.svg, "pointermove", 484, 480);
    expect(node("c")).toMatchObject({ x: 480, y: 480 });
    ptr(els.svg, "pointermove", 515, 490);
    expect(node("c")).toMatchObject({ x: 512, y: 496 });
    ptr(els.svg, "pointermove", 530, 520);
    expect(node("c")).toMatchObject({ x: 528, y: 528 });
    ptr(els.svg, "pointerup", 530, 520);
    expect(m.S.undoStack).toHaveLength(1);
    expect(m.S.inspectorClosed).toBe(true);
  });
  it("枠を動かすと中のノードも同じだけ動く", () => {
    ptr($('[data-id="f"] .f-hit'), "pointerdown", -64, -64);
    ptr(els.svg, "pointermove", -32, -64);
    ptr(els.svg, "pointerup", -32, -64);
    expect(m.S.doc.nodes.map((n) => n.x)).toEqual([-32, 32, 192, 480]);
  });
  it("ほかの指の動き・離しは無視する", () => {
    ptr(card("c"), "pointerdown", 480, 480);
    ptr(els.svg, "pointermove", 600, 600, { pointerId: 9 });
    ptr(els.svg, "pointerup", 600, 600, { pointerId: 9 });
    expect(node("c")).toMatchObject({ x: 480, y: 480 });
  });
  it("ダブルクリックでノード・線を選んでラベル欄を開く。何もないところでは何もしない", () => {
    setDoc({ nodes: m.S.doc.nodes, edges: [{ id: "e", from: "a", to: "b" }] });
    els.svg.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(m.S.sel).toBeNull();
    card("a").dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(m.S.sel).toEqual({ kind: "node", id: "a" });
    expect(m.S.inspectorClosed).toBe(false);
    $(".edge .e-hit").dispatchEvent(
      new MouseEvent("dblclick", { bubbles: true }),
    );
    expect(m.S.sel).toEqual({ kind: "edge", id: "e" });
  });
});

describe("canvas: 接続モードのタップ", () => {
  beforeEach(() => {
    setDoc({
      nodes: [frame("f", -64, -64), icon("a", 0, 0), icon("b", 160, 0)],
    });
    m.actions.setConnectMode(true);
  });
  it("1つ目のタップで始点にし、2つ目の別のノードで繋ぐ", () => {
    tap(card("a"));
    expect(m.S.pending).toBe("a");
    expect(m.S.toast.msg).toBe("繋ぎ先をタップ");
    expect(m.S.sel).toBeNull();
    tap(card("b"));
    expect(m.S.doc.edges).toMatchObject([{ from: "a", to: "b" }]);
    expect(m.S.pending).toBeNull();
  });
  it("同じノードをもう一度タップしたら始点を外す", () => {
    tap(card("a"));
    tap(card("a"));
    expect(m.S.pending).toBeNull();
    expect(m.S.doc.edges).toEqual([]);
  });
  it("枠のタップは接続ではなく選択", () => {
    tap($('[data-id="f"] .f-hit'), -64, -64);
    expect(m.S.sel).toEqual({ kind: "node", id: "f" });
    expect(m.S.pending).toBeNull();
  });
});

describe("canvas: つまみをドラッグして繋ぐ", () => {
  beforeEach(() => {
    setDoc({ nodes: [icon("a", 0, 0), icon("b", 160, 0)] });
    tap(card("a"));
  });
  // 描き直すと要素が入れ替わるので、呼ばれたときの要素を返す
  const over = (id: string | null) =>
    vi
      .spyOn(document, "elementFromPoint")
      .mockImplementation(() => (id ? card(id) : null));

  it("つまみから引いた線を、離した位置のノードに繋ぐ。重なっているノードは強調する", () => {
    ptr($("[data-handle] .h-conn"), "pointerdown", 40, 0);
    expect(m.S.tmpLine).toEqual({ x1: 0, y1: 0, x2: 40, y2: 0 });
    over("a");
    ptr(els.svg, "pointermove", 60, 0);
    expect(m.S.hoverId).toBeNull();
    over("b");
    ptr(els.svg, "pointermove", 150, 0);
    expect(m.S.hoverId).toBe("b");
    ptr(els.svg, "pointermove", 155, 0);
    expect(m.S.tmpLine).toEqual({ x1: 0, y1: 0, x2: 155, y2: 0 });
    ptr(els.svg, "pointerup", 155, 0);
    expect(m.S.doc.edges).toMatchObject([{ from: "a", to: "b" }]);
    expect(m.S).toMatchObject({ tmpLine: null, hoverId: null });
  });
  it("ノードの無いところ・始点の上で離したら繋がない", () => {
    ptr($("[data-handle] .h-conn"), "pointerdown", 40, 0);
    over(null);
    ptr(els.svg, "pointerup", 300, 300);
    over("a");
    ptr($("[data-handle] .h-conn"), "pointerdown", 40, 0);
    ptr(els.svg, "pointerup", 0, 0);
    expect(m.S.doc.edges).toEqual([]);
    expect(m.S.tmpLine).toBeNull();
  });
  it("data-id の無いノードの上では強調も接続もしない", () => {
    const ghost = document.createElementNS("http://www.w3.org/2000/svg", "g");
    ghost.setAttribute("class", "node");
    els.nodes.append(ghost);
    ptr($("[data-handle] .h-conn"), "pointerdown", 40, 0);
    vi.spyOn(document, "elementFromPoint").mockReturnValue(ghost);
    ptr(els.svg, "pointermove", 150, 0);
    expect(m.S.hoverId).toBeNull();
    ptr(els.svg, "pointerup", 150, 0);
    expect(m.S.doc.edges).toEqual([]);
  });
  it("引いている途中で始点のノードが消えたら仮の線を動かさない", () => {
    ptr($("[data-handle] .h-conn"), "pointerdown", 40, 0);
    m.S.doc.nodes.shift();
    ptr(els.svg, "pointermove", 100, 0);
    expect(m.S.tmpLine).toEqual({ x1: 0, y1: 0, x2: 40, y2: 0 });
  });
});

describe("canvas: 枠のリサイズ", () => {
  beforeEach(() => {
    setDoc({ nodes: [frame("f", 0, 0)] });
    tap($('[data-id="f"] .f-hit'));
  });
  it("右下のつまみで大きさを変え（グリッドに吸着）、最小サイズより小さくしない", () => {
    ptr($("[data-resize]"), "pointerdown", 320, 192);
    ptr(els.svg, "pointermove", 360, 242);
    expect(node("f")).toMatchObject({ w: 368, h: 240 });
    ptr(els.svg, "pointermove", -400, -400);
    expect(node("f")).toMatchObject({ w: 96, h: 64 });
    ptr(els.svg, "pointerup", -400, -400);
    expect(m.S.undoStack).toHaveLength(1);
  });
  it("data-id の無い枠のつまみはリサイズにせず、表示を動かす", () => {
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    g.setAttribute("class", "frame");
    const rz = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    rz.setAttribute("data-resize", "");
    g.append(rz);
    els.frames.append(g);
    ptr(rz, "pointerdown", 100, 100);
    ptr(els.svg, "pointermove", 150, 130);
    expect(node("f")).toMatchObject({ w: 320, h: 192 });
    expect(m.S.view).toMatchObject({ x: 50, y: 30 });
  });
  it("動かさずに離したら履歴を積まない。途中で枠が消えたら何もしない", () => {
    ptr($("[data-resize]"), "pointerdown", 320, 192);
    ptr(els.svg, "pointerup", 320, 192);
    expect(m.S.undoStack).toEqual([]);
    ptr($("[data-resize]"), "pointerdown", 320, 192);
    m.S.doc.nodes = [];
    expect(() => ptr(els.svg, "pointermove", 400, 300)).not.toThrow();
    expect(m.S.undoStack).toEqual([]);
  });
});

describe("canvas: 線の選択・パン・ピンチ・ホイール", () => {
  beforeEach(() => {
    setDoc({
      nodes: [icon("a", 0, 0), icon("b", 160, 0)],
      edges: [{ id: "e", from: "a", to: "b" }],
    });
  });
  it("線をタップで選び、もう一度タップでプロパティ欄を開く（指が少し動いても線は動かさない）", () => {
    ptr($(".edge .e-hit"), "pointerdown", 80, 0);
    ptr(els.svg, "pointermove", 120, 40);
    ptr(els.svg, "pointerup", 120, 40);
    expect(m.S.doc.nodes.map((n) => n.x)).toEqual([0, 160]);
    expect(m.S.view).toMatchObject({ x: 0, y: 0 });
    expect(m.S.sel).toEqual({ kind: "edge", id: "e" });
    expect(m.S.inspectorClosed).toBe(true);
    tap($(".edge .e-hit"));
    expect(m.S.inspectorClosed).toBe(false);
  });
  it("何もないところのタップで選択と接続の始点を外す", () => {
    m.S.sel = { kind: "node", id: "a" };
    m.S.pending = "a";
    tap(els.svg, 400, 400);
    expect(m.S).toMatchObject({ sel: null, pending: null });
  });
  it("何もないところのドラッグで表示を動かす（4px 未満は動かさない）。動かしたら選択は保つ", () => {
    m.S.sel = { kind: "node", id: "a" };
    ptr(els.svg, "pointerdown", 100, 100);
    ptr(els.svg, "pointermove", 102, 101);
    expect(m.S.view).toMatchObject({ x: 0, y: 0 });
    ptr(els.svg, "pointermove", 150, 130);
    expect(m.S.view).toMatchObject({ x: 50, y: 30 });
    expect(els.svg.classList.contains("panning")).toBe(true);
    ptr(els.svg, "pointerup", 150, 130);
    expect(els.svg.classList.contains("panning")).toBe(false);
    expect(m.S.sel).not.toBeNull();
  });
  it("マウスの中ボタンはノードの上でもすぐに表示を動かす", () => {
    ptr(card("a"), "pointerdown", 0, 0, { pointerType: "mouse", button: 1 });
    ptr(els.svg, "pointermove", 2, 1, { pointerType: "mouse", button: 1 });
    expect(m.S.view).toMatchObject({ x: 2, y: 1 });
    expect(m.S.sel).toBeNull();
  });
  it("2本指で拡大縮小し、指が1本になったら終わる。3本目は無視する", () => {
    ptr(els.svg, "pointerdown", 100, 100, { pointerId: 1 });
    ptr(els.svg, "pointerdown", 200, 100, { pointerId: 2 });
    ptr(els.svg, "pointerdown", 300, 300, { pointerId: 3 });
    ptr(els.svg, "pointermove", 300, 100, { pointerId: 2 });
    // 指の間隔 100 → 200 で 2 倍。始めの中点 (150, 100) を今の中点 (200, 100) に合わせる
    expect(m.S.view).toEqual({ x: -100, y: -100, k: 2 });
    ptr(els.svg, "pointerup", 300, 100, { pointerId: 2 });
    ptr(els.svg, "pointerup", 300, 300, { pointerId: 3 });
    ptr(els.svg, "pointermove", 500, 500, { pointerId: 1 });
    ptr(els.svg, "pointerup", 500, 500, { pointerId: 1 });
    // ピンチが終わったあとに残った指を動かし・離しても、表示も選択も変えない
    expect(m.S.view).toEqual({ x: -100, y: -100, k: 2 });
    expect(m.S.sel).toBeNull();
  });
  it("ノードを動かしている途中で2本目の指が触れたら、そこまでの移動を保存してピンチにする", () => {
    vi.useFakeTimers();
    ptr(card("a"), "pointerdown", 0, 0, { pointerId: 1 });
    ptr(els.svg, "pointermove", 32, 0, { pointerId: 1 });
    ptr(els.svg, "pointerdown", 100, 0, { pointerId: 2 });
    vi.advanceTimersByTime(300);
    expect(
      JSON.parse(localStorage.getItem("webtools:cf_diagram")!).doc.nodes[0].x,
    ).toBe(32);
    expect(m.S.tmpLine).toBeNull();
  });
  const wheels: Array<
    [string, WheelEventInit, Partial<{ x: number; y: number; k: number }>]
  > = [
    [
      "ホイールは表示を動かす",
      { deltaX: 10, deltaY: 20 },
      { x: -10, y: -20, k: 1 },
    ],
    [
      "行単位のホイールは 16 倍",
      { deltaX: 1, deltaY: 2, deltaMode: 1 },
      { x: -16, y: -32, k: 1 },
    ],
    [
      "Ctrl+ホイールは拡大縮小",
      { ctrlKey: true, deltaY: -400 },
      { k: Math.exp(1) },
    ],
    [
      "⌘+ホイール（行単位）も拡大縮小",
      { metaKey: true, deltaY: -10, deltaMode: 1 },
      { k: Math.exp(0.5) },
    ],
  ];
  it.each(wheels)("%s", (_, init, expected) => {
    const ev = wheel(init);
    expect(ev.defaultPrevented).toBe(true);
    expect(m.S.view).toEqual(
      expect.objectContaining(
        Object.fromEntries(
          Object.entries(expected).map(([k, v]) => [k, expect.closeTo(v)]),
        ),
      ),
    );
  });
  it("外したあとはポインター操作を受けない", () => {
    detach();
    tap($(".edge .e-hit"));
    expect(m.S.sel).toBeNull();
    detach = () => {};
  });
});
