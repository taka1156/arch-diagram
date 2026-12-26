import { describe, expect, it } from "vite-plus/test";
import {
  bounds,
  edgeGeom,
  edgeLabelRect,
  edgeLabelSize,
  frameLabelRect,
  iconLabelRect,
  iconScale,
  inflate,
  insideFrame,
  lines,
  nodeBox,
  nodeLookup,
  nodeRect,
  nodesInFrame,
  overlaps,
  rayBox,
  rectGap,
  sortedFrames,
  textFontSize,
  textWidth,
} from "../src/index";
import type {
  DiagramDoc,
  DiagramNode,
  FrameNode,
  IconNode,
  Rect,
  TextNode,
} from "../src/index";
import { edge, frame, icon, text } from "./fixtures/build";

const doc = (
  nodes: DiagramDoc["nodes"],
  edges: DiagramDoc["edges"] = [],
): DiagramDoc => ({
  nodes,
  edges,
});
/** 小数の誤差を許して矩形を比べる */
const expectRect = (r: Rect | null, e: Rect) => {
  expect(r).not.toBeNull();
  for (const k of ["x0", "y0", "x1", "y1"] as const) {
    expect(r![k]).toBeCloseTo(e[k]);
  }
};

describe("geometry", () => {
  it("textWidth：全角は fs、半角は 0.6fs", () => {
    expect(textWidth("ab", 10)).toBe(12);
    expect(textWidth("あい", 10)).toBe(20);
  });
  it("アイコンの箱：ラベル無し／1行／2行／大きさ", () => {
    expect(nodeBox(icon("a", 0, 0) as IconNode)).toEqual({
      l: -36,
      r: 36,
      t: -36,
      b: 34,
    });
    expect(nodeBox(icon("a", 0, 0, { label: "x" }) as IconNode).b).toBe(
      34 + 19,
    );
    expect(nodeBox(icon("a", 0, 0, { label: "x\ny" }) as IconNode).b).toBe(
      34 + 34,
    );
    expect(nodeBox(icon("a", 0, 0, { size: "xl" }) as IconNode)).toEqual({
      l: -68,
      r: 68,
      t: -68,
      b: 66,
    });
  });
  it("テキストの箱は文字数と大きさで決まる", () => {
    const b = nodeBox(
      text("t", 0, 0, { label: "abcd", size: "l" }) as TextNode,
    );
    // 幅 4*0.6*20=48、高さ 20*1.35=27
    expect(b).toEqual({ l: -32, r: 32, t: -19.5, b: 19.5, fs: 20 });
  });
  it("直線のエッジは箱の縁から縁へ", () => {
    const d = doc([icon("a", 0, 0), icon("b", 200, 0)], [edge("e", "a", "b")]);
    expect(edgeGeom(d.edges[0], nodeLookup(d))).toEqual({
      d: "M36 0L164 0",
      mx: 100,
      my: 0,
    });
  });
  it("カギ線は横長なら横→縦→横", () => {
    const d = doc(
      [icon("a", 0, 0), icon("b", 200, 100)],
      [edge("e", "a", "b", { route: "elbow" })],
    );
    expect(edgeGeom(d.edges[0], nodeLookup(d))).toEqual({
      d: "M36 0H100V100H164",
      mx: 100,
      my: 50,
    });
  });
  it("カギ線は縦長なら縦→横→縦", () => {
    const d = doc(
      [icon("a", 0, 0), icon("b", 50, 200)],
      [edge("e", "a", "b", { route: "elbow" })],
    );
    expect(edgeGeom(d.edges[0], nodeLookup(d))).toEqual({
      d: "M0 34V99H50V164",
      mx: 25,
      my: 99,
    });
  });
  it("端のノードが無い・枠のときは経路なし", () => {
    const d = doc(
      [icon("a", 0, 0), frame("f", 100, 100, 96, 64)],
      [edge("e", "a", "x"), edge("g", "a", "f")],
    );
    expect(edgeGeom(d.edges[0], nodeLookup(d))).toBeNull();
    expect(edgeGeom(d.edges[1], nodeLookup(d))).toBeNull();
  });
  it("全体範囲は枠とラベル幅を含む", () => {
    expect(bounds(doc([]))).toBeNull();
    const d = doc([
      icon("a", 0, 0, { label: "とても長いラベル" }),
      frame("f", 100, 100, 96, 64),
    ]);
    // ラベル幅 8*12/2 = 48 > 36
    expect(bounds(d)).toEqual({ x: -48, y: -36, w: 244, h: 200 });
    expect(nodeRect(d.nodes[0]).x0).toBe(-48);
  });
});

describe("geometry: 文字と大きさ", () => {
  it("lines：undefined は空の1行、改行で分ける", () => {
    expect(lines(undefined)).toEqual([""]);
    expect(lines("a\nb")).toEqual(["a", "b"]);
  });
  it("textWidth：U+2E80 までは半角、それより後ろは全角（境界値）", () => {
    expect(textWidth("\u2e80", 10)).toBe(6);
    expect(textWidth("\u2e81", 10)).toBe(10);
  });
  it("size が無い・不明なら、アイコンは等倍、テキストは 15px", () => {
    expect(iconScale({})).toBe(1);
    expect(iconScale({ size: "zz" })).toBe(1);
    expect(iconScale({ size: "l" })).toBe(1.5);
    expect(textFontSize(text("t", 0, 0) as TextNode)).toBe(15);
    expect(textFontSize(text("t", 0, 0, { size: "s" }) as TextNode)).toBe(12);
  });
  it("エッジのラベル板は最も長い行の幅＋10、行数×14＋4", () => {
    expect(edgeLabelSize("あ\nあい")).toEqual({ w: 32, h: 32 });
  });
});

describe("geometry: ラベルの矩形", () => {
  it("アイコンのラベル：無ければ null、あれば最も長い行の幅と行数で決まる", () => {
    expect(iconLabelRect(icon("a", 0, 0) as IconNode)).toBeNull();
    // 幅 max(12, 24)/2 = 12。上端 32+18-12 = 38、下端 38 + 1行*15 + 12 + 3 = 68
    expectRect(
      iconLabelRect(icon("a", 0, 0, { label: "あ\nあい" }) as IconNode),
      {
        x0: -12,
        y0: 38,
        x1: 12,
        y1: 68,
      },
    );
    // 特大は c = 64。上端 32 + 64+18-12 = 102
    expectRect(
      iconLabelRect(icon("a", 16, 32, { label: "あ", size: "xl" }) as IconNode),
      {
        x0: 10,
        y0: 102,
        x1: 22,
        y1: 117,
      },
    );
  });
  it("枠の見出し：無ければ null、あれば左上 (12, 22) から 13px 太字の幅", () => {
    expect(frameLabelRect(frame("f", 0, 0, 160, 96) as FrameNode)).toBeNull();
    // 幅 2*13*1.05 = 27.3
    expectRect(
      frameLabelRect(
        frame("f", 32, 48, 160, 96, { label: "あい" }) as FrameNode,
      ),
      {
        x0: 44,
        y0: 57,
        x1: 71.3,
        y1: 73,
      },
    );
  });
  it("エッジのラベル板：ラベルが無い・経路が引けないときは null、あれば中点が中心", () => {
    const d = doc(
      [icon("a", 0, 0), icon("b", 200, 0)],
      [
        edge("e1", "a", "b"),
        edge("e2", "a", "x", { label: "あ" }),
        edge("e3", "a", "b", { label: "あ" }),
      ],
    );
    const nodeOf = nodeLookup(d);
    expect(edgeLabelRect(d.edges[0], nodeOf)).toBeNull();
    expect(edgeLabelRect(d.edges[1], nodeOf)).toBeNull();
    // 中点 (100, 0)、板は 21×18
    expectRect(edgeLabelRect(d.edges[2], nodeOf), {
      x0: 89.5,
      y0: -9,
      x1: 110.5,
      y1: 9,
    });
  });
});

describe("geometry: 線の端", () => {
  // アイコンの箱は l:-36 r:36 t:-36 b:34
  const a = icon("a", 0, 0) as IconNode;
  const table: Array<[string, number, number, { x: number; y: number }]> = [
    ["同じ点なら中心", 0, 0, { x: 0, y: 0 }],
    ["右へは右の縁", 200, 0, { x: 36, y: 0 }],
    ["左へは左の縁", -200, 0, { x: -36, y: 0 }],
    ["上へは上の縁", 0, -200, { x: 0, y: -36 }],
    ["下へは下の縁", 0, 200, { x: 0, y: 34 }],
    ["斜めは先に当たる縁（下の縁が近い）", 100, 100, { x: 34, y: 34 }],
  ];
  it.each(table)("rayBox：%s", (_, tx, ty, expected) => {
    const p = rayBox(a, tx, ty);
    expect(p.x).toBeCloseTo(expected.x);
    expect(p.y).toBeCloseTo(expected.y);
  });

  it("カギ線は左向きなら左の縁から出て右の縁に入る", () => {
    const d = doc(
      [icon("a", 200, 0), icon("b", 0, 100)],
      [edge("e", "a", "b", { route: "elbow" })],
    );
    expect(edgeGeom(d.edges[0], nodeLookup(d))).toEqual({
      d: "M164 0H100V100H36",
      mx: 100,
      my: 50,
    });
  });
  it("カギ線は上向きなら上の縁から出て下の縁に入る", () => {
    const d = doc(
      [icon("a", 50, 200), icon("b", 0, 0)],
      [edge("e", "a", "b", { route: "elbow" })],
    );
    expect(edgeGeom(d.edges[0], nodeLookup(d))).toEqual({
      d: "M50 164V99H0V34",
      mx: 25,
      my: 99,
    });
  });
  it("カギ線は横と縦の差が同じなら横→縦→横（境界値）", () => {
    const d = doc(
      [icon("a", 0, 0), icon("b", 100, 100)],
      [edge("e", "a", "b", { route: "elbow" })],
    );
    expect(edgeGeom(d.edges[0], nodeLookup(d))).toEqual({
      d: "M36 0H50V100H64",
      mx: 50,
      my: 50,
    });
  });
  it("始点のノードが無い・枠のときも経路なし", () => {
    const d = doc(
      [icon("a", 0, 0), frame("f", 100, 100, 96, 64)],
      [edge("e", "x", "a"), edge("g", "f", "a")],
    );
    expect(edgeGeom(d.edges[0], nodeLookup(d))).toBeNull();
    expect(edgeGeom(d.edges[1], nodeLookup(d))).toBeNull();
  });
});

describe("geometry: 枠の中", () => {
  const f = frame("f", 0, 0, 320, 192) as FrameNode;
  // アイコン・文字は中心で、枠は全体で判定する。境界ちょうどは内側
  const table: Array<[string, DiagramNode, boolean]> = [
    ["アイコンの中心が内側", icon("a", 160, 96), true],
    ["アイコンの中心が左上の角", icon("a", 0, 0), true],
    ["アイコンの中心が右下の角", icon("a", 320, 192), true],
    ["アイコンの中心が左の外", icon("a", -16, 96), false],
    ["アイコンの中心が右の外", icon("a", 336, 96), false],
    ["アイコンの中心が上の外", icon("a", 160, -16), false],
    ["アイコンの中心が下の外", icon("a", 160, 208), false],
    ["テキストの中心が内側", text("t", 160, 96), true],
    ["枠がすっぽり入る", frame("g", 32, 32, 96, 64), true],
    ["同じ大きさの枠", frame("g", 0, 0, 320, 192), true],
    ["枠が左にはみ出す", frame("g", -16, 32, 96, 64), false],
    ["枠が上にはみ出す", frame("g", 32, -16, 96, 64), false],
    ["枠が右にはみ出す", frame("g", 240, 32, 96, 64), false],
    ["枠が下にはみ出す", frame("g", 32, 144, 96, 64), false],
  ];
  it.each(table)("insideFrame：%s", (_, n, expected) => {
    expect(insideFrame(f, n)).toBe(expected);
  });

  it("nodesInFrame は枠自身と外のノードを含めない", () => {
    const d = doc([
      f,
      icon("in", 160, 96),
      icon("out", 480, 96),
      frame("g", 32, 32, 96, 64),
    ]);
    expect(nodesInFrame(d, f).map((n) => n.id)).toEqual(["in", "g"]);
  });
  it("sortedFrames は枠だけを面積の大きい順に並べる", () => {
    const d = doc([
      frame("s", 0, 0, 96, 64),
      icon("a", 0, 0),
      frame("b", 0, 0, 320, 192),
    ]);
    expect(sortedFrames(d).map((n) => n.id)).toEqual(["b", "s"]);
  });
});

describe("geometry: 矩形の計算", () => {
  const a: Rect = { x0: 0, y0: 0, x1: 10, y1: 10 };
  it("rectGap：横に離れる・縦に離れる・重なる（負）", () => {
    expect(rectGap(a, { x0: 20, y0: 0, x1: 30, y1: 10 })).toBe(10);
    expect(rectGap(a, { x0: 0, y0: 25, x1: 10, y1: 35 })).toBe(15);
    expect(rectGap(a, { x0: 5, y0: 5, x1: 15, y1: 15 })).toBe(-5);
  });
  it("inflate：正なら広げ、負なら縮める", () => {
    expect(inflate(a, 2)).toEqual({ x0: -2, y0: -2, x1: 12, y1: 12 });
    expect(inflate(a, -2)).toEqual({ x0: 2, y0: 2, x1: 8, y1: 8 });
  });
  const table: Array<[string, Rect, boolean]> = [
    ["一部が重なる", { x0: 5, y0: 5, x1: 15, y1: 15 }, true],
    ["右に辺で接する", { x0: 10, y0: 0, x1: 20, y1: 10 }, false],
    ["左に離れる", { x0: -20, y0: 0, x1: -10, y1: 10 }, false],
    ["下に辺で接する", { x0: 0, y0: 10, x1: 10, y1: 20 }, false],
    ["上に離れる", { x0: 0, y0: -20, x1: 10, y1: -5 }, false],
  ];
  it.each(table)("overlaps：%s", (_, b, expected) => {
    expect(overlaps(a, b)).toBe(expected);
  });
});
