import { describe, expect, it } from "vite-plus/test";
import {
  migrate,
  normalizeDoc,
  normalizeEdge,
  normalizeFile,
  validate,
} from "../src/index";
import type { DiagramNode } from "../src/index";
import { edge, file, frame, icon, text } from "./fixtures/build";

describe("normalize", () => {
  it("座標をグリッドに丸め、枠は最小サイズまで広げる", () => {
    const d = normalizeDoc({
      nodes: [icon("a", 7, 9), frame("f", 1, 2, 50, 40)],
      edges: [],
    });
    expect(d.nodes[0]).toMatchObject({ x: 0, y: 16 });
    expect(d.nodes[1]).toMatchObject({ x: 0, y: 0, w: 96, h: 64 });
  });
  it("snap: false なら整数に丸めるだけ", () => {
    expect(
      normalizeDoc({ nodes: [icon("a", 7.4, 9.6)], edges: [] }, { snap: false })
        .nodes[0],
    ).toMatchObject({ x: 7, y: 10 });
  });
  it("エッジの省略値を埋め、項目の順序をそろえる", () => {
    const d = normalizeDoc({ nodes: [], edges: [edge("e", "a", "b")] });
    expect(Object.entries(d.edges[0])).toEqual([
      ["id", "e"],
      ["from", "a"],
      ["to", "b"],
      ["label", ""],
      ["style", "solid"],
      ["arrow", "end"],
      ["route", "straight"],
    ]);
  });
  it('アイコンの size "m" は持たない（エディターと同じ）、テキストは size を持つ', () => {
    const d = normalizeDoc({
      nodes: [
        icon("a", 0, 0, { size: "m" }),
        icon("b", 160, 0, { size: "l" }),
        text("t", 0, 160),
      ],
      edges: [],
    });
    expect(d.nodes[0]).not.toHaveProperty("size");
    expect(d.nodes[1]).toMatchObject({ size: "l" });
    expect(d.nodes[2]).toMatchObject({ size: "m" });
  });
  it("正規化しても validate の結果は変わらない（作例相当）", () => {
    const f = file([icon("a", 0, 0), icon("b", 160, 0)], [edge("e", "a", "b")]);
    expect(validate(normalizeFile(f)).ok).toBe(true);
  });
  it("normalizeFile は view などエディター内部の項目を落とす", () => {
    const out = normalizeFile({
      ...file([]),
      app: "cf_diagram",
      settings: { credit: false },
    });
    expect(out).toEqual({
      v: 1,
      doc: { nodes: [], edges: [] },
      app: "cf_diagram",
      settings: { credit: false },
    });
  });
});

describe("migrate", () => {
  it("{ nodes, edges } だけの旧形式を v1 に包む", () => {
    expect(migrate({ nodes: [], edges: [] })).toEqual({
      v: 1,
      doc: { nodes: [], edges: [] },
    });
  });
  it("doc があり v が無いものは v: 1 とみなす", () => {
    expect(migrate({ doc: { nodes: [], edges: [] } })).toMatchObject({ v: 1 });
  });
  it("v1 とそれ以外はそのまま", () => {
    const v1 = file([]);
    expect(migrate(v1)).toBe(v1);
    expect(migrate(null)).toBeNull();
    expect(migrate({ v: 2, doc: {} })).toEqual({ v: 2, doc: {} });
  });
});

describe("normalize: 省略と引き継ぎ", () => {
  it("label が無いノードは空文字にする", () => {
    const { label: _, ...noLabel } = icon("a", 0, 0);
    expect(
      normalizeDoc({ nodes: [noLabel as DiagramNode], edges: [] }).nodes[0],
    ).toMatchObject({
      label: "",
    });
  });
  it("枠の color・fill は、あれば引き継ぎ、無ければ持たない", () => {
    const d = normalizeDoc({
      nodes: [
        frame("f", 0, 0, 96, 64, { color: "#2563eb", fill: false }),
        frame("g", 160, 0, 96, 64),
      ],
      edges: [],
    });
    expect(d.nodes[0]).toMatchObject({ color: "#2563eb", fill: false });
    expect(d.nodes[1]).not.toHaveProperty("color");
    expect(d.nodes[1]).not.toHaveProperty("fill");
  });
  it("エッジの値が指定されていればそのまま使う", () => {
    const e = edge("e", "a", "b", {
      label: "L",
      style: "dashed",
      arrow: "both",
      route: "elbow",
    });
    expect(normalizeEdge(e)).toEqual({
      id: "e",
      from: "a",
      to: "b",
      label: "L",
      style: "dashed",
      arrow: "both",
      route: "elbow",
    });
  });
  it("normalizeFile：app・settings が無ければ v と doc だけ", () => {
    expect(normalizeFile(file([]))).toEqual({
      v: 1,
      doc: { nodes: [], edges: [] },
    });
  });
});

describe("migrate: そのまま返すもの", () => {
  it("nodes か edges が配列でなければ包まない", () => {
    const notArray = { nodes: [], edges: "x" };
    expect(migrate(notArray)).toBe(notArray);
    const noEdges = { nodes: [] };
    expect(migrate(noEdges)).toBe(noEdges);
  });
  it("配列はオブジェクトとして扱わない", () => {
    const arr: Array<unknown> = [];
    expect(migrate(arr)).toBe(arr);
  });
});
