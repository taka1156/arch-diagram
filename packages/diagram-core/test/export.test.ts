import { describe, expect, it } from "vite-plus/test";
import {
  EXAMPLES,
  ICONS,
  OCTICONS_ALL_CATEGORY,
  bounds,
  buildDrawio,
  buildDrawioLibrary,
  getIcon,
  toMermaid,
} from "../src/index";
import type { DiagramDoc, IconEntry } from "../src/index";
import { edge, frame, icon, text } from "./fixtures/build";

const doc = (
  nodes: DiagramDoc["nodes"],
  edges: DiagramDoc["edges"] = [],
): DiagramDoc => ({
  nodes,
  edges,
});
const dataOf = (id: string) => `data:${id}`;
/** セル id の style 属性 */
const styleOf = (xml: string, id: string) =>
  xml.match(new RegExp(`<mxCell id="${id}"[^>]*style="([^"]*)"`))?.[1];
const pair = (extra: Record<string, unknown> = {}) =>
  doc(
    [icon("a", 0, 0, { label: "A" }), icon("b", 160, 0, { label: "B" })],
    [edge("e", "a", "b", extra)],
  );

describe("draw.io", () => {
  const ex = EXAMPLES[0].diagram.doc;
  it("draw.io はノード・エッジ・出典のセルを持つ", () => {
    const xml = buildDrawio(ex, { dataOf });
    expect(xml.match(/vertex="1"/g)).toHaveLength(6 + 1);
    expect(xml.match(/edge="1"/g)).toHaveLength(4);
    expect(xml).toContain('source="cw" target="cr"');
  });
  it("空の図は書き出せない", () => {
    expect(() => buildDrawio(doc([]), { dataOf })).toThrow("図が空です");
  });
  it("枠：色が無ければ既定の色・塗りなし、色と塗りがあればその色で塗る", () => {
    const xml = buildDrawio(
      doc([
        frame("f", 0, 0, 160, 96),
        frame("g", 320, 0, 160, 96, { color: "#2563eb", fill: true }),
      ]),
      { dataOf },
    );
    expect(styleOf(xml, "cf")).toContain("strokeColor=#8c959f;fillColor=none;");
    expect(styleOf(xml, "cg")).toContain(
      "strokeColor=#2563eb;fillColor=#2563eb;",
    );
    expect(xml).toContain(
      '<mxGeometry x="320" y="0" width="160" height="96" as="geometry"/>',
    );
  });
  it("テキスト：文字の箱の大きさと文字サイズのセル", () => {
    const xml = buildDrawio(
      doc([text("t", 0, 0, { label: "abcd", size: "l" })]),
      { dataOf },
    );
    expect(styleOf(xml, "ct")).toMatch(/^text;.*fontSize=20;/);
    expect(xml).toContain(
      '<mxGeometry x="-32" y="-19.5" width="64" height="39" as="geometry"/>',
    );
  });
  it("アイコン：48px × 倍率の画像セル", () => {
    const xml = buildDrawio(doc([icon("a", 0, 0, { size: "l" })]), { dataOf });
    expect(styleOf(xml, "ca")).toMatch(
      /^shape=image;.*image=data:image\/svg\+xml,/,
    );
    expect(xml).toContain(
      '<mxGeometry x="-36" y="-36" width="72" height="72" as="geometry"/>',
    );
  });

  const edges: Array<
    [string, Record<string, unknown>, Array<string>, Array<string>]
  > = [
    [
      "省略時は終点の矢印・実線・直線",
      {},
      ["endArrow=classic;startArrow=none;dashed=0;"],
      ["edgeStyle"],
    ],
    ["矢印なし", { arrow: "none" }, ["endArrow=none;startArrow=none;"], []],
    [
      "両方の矢印",
      { arrow: "both" },
      ["endArrow=classic;startArrow=classic;"],
      [],
    ],
    ["破線", { style: "dashed" }, ["dashed=1;"], []],
    ["カギ線", { route: "elbow" }, ["edgeStyle=orthogonalEdgeStyle;"], []],
  ];
  it.each(edges)("エッジ：%s", (_, extra, has, hasNot) => {
    const style = styleOf(buildDrawio(pair(extra), { dataOf }), "ce")!;
    for (const x of has) {
      expect(style).toContain(x);
    }
    for (const x of hasNot) {
      expect(style).not.toContain(x);
    }
  });

  it("ラベルは HTML にしてから XML の属性にエスケープする（改行は <br>）", () => {
    const xml = buildDrawio(doc([icon("a", 0, 0, { label: "a&b\nc" })]), {
      dataOf,
    });
    expect(xml).toContain('value="a&amp;amp;b&lt;br&gt;c"');
  });
  it("出典：使った素材があれば右下にセル、credit: false や汎用アイコンだけなら出さない", () => {
    const d = doc([icon("a", 0, 0)]);
    const xml = buildDrawio(d, { dataOf });
    const b = bounds(d)!;
    expect(xml).toContain(
      'value="Icons: Cloudflare Developer Documentation (CC BY 4.0, recolored)"',
    );
    expect(xml).toContain(
      `<mxGeometry x="${b.x + b.w - 420}" y="${b.y + b.h + 12}" width="420" height="20"`,
    );
    expect(
      buildDrawio(d, { dataOf, settings: { credit: false } }),
    ).not.toContain('id="credit"');
    expect(
      buildDrawio(doc([icon("a", 0, 0, { icon: "g-user" })]), { dataOf }),
    ).not.toContain('id="credit"');
  });

  it("ライブラリは Cloudflare → GitHub → ロゴ → Octicons 全件 → 汎用の順（系統の中はカタログ順）", () => {
    const lib = buildDrawioLibrary({ dataOf });
    const body = lib.slice("<mxlibrary>".length, -"</mxlibrary>".length);
    expect(body).not.toContain("<");
    const items: unknown = JSON.parse(
      body.replaceAll("&lt;", "<").replaceAll("&amp;", "&"),
    );
    const labels = (pred: (ic: IconEntry) => boolean) =>
      ICONS.filter(pred).map((ic) => ic.label);
    const titles = [
      ...labels((ic) => ic.family === "cloudflare"),
      ...labels(
        (ic) =>
          ic.family === "octicons" && ic.category !== OCTICONS_ALL_CATEGORY,
      ),
      ...labels((ic) => ic.family === "simple-icons"),
      ...labels((ic) => ic.category === OCTICONS_ALL_CATEGORY),
      ...labels((ic) => ic.family === "generic"),
    ];
    expect(items).toEqual(
      titles.map((title) => expect.objectContaining({ title })),
    );
  });
});

describe("Mermaid", () => {
  const ex = EXAMPLES[0].diagram.doc;
  it("Mermaid は枠を subgraph にし、線の種類を変える", () => {
    expect(toMermaid(ex)).toBe(
      [
        "flowchart LR",
        '    n1["ユーザー"]',
        '    subgraph n2["Cloudflare"]',
        '        n3["Access"]',
        '        n4["Workers"]',
        '        n5["R2"]',
        '        n6["D1"]',
        "    end",
        '    n1 -->|"HTTPS"| n3',
        "    n3 --> n4",
        '    n4 -.->|"Binding"| n5',
        '    n4 -.->|"Binding"| n6',
        "",
      ].join("\n"),
    );
  });

  const ops: Array<[string, string, string]> = [
    ["end", "solid", "-->"],
    ["end", "dashed", "-.->"],
    ["both", "solid", "<-->"],
    ["both", "dashed", "<-.->"],
    ["none", "solid", "---"],
    ["none", "dashed", "-.-"],
  ];
  it.each(ops)("矢印 %s・%s は %s", (arrow, style, op) => {
    expect(toMermaid(pair({ arrow, style }))).toContain(`\n    n1 ${op} n2\n`);
  });

  it('ラベルの " は #quot;、改行は <br/>', () => {
    expect(toMermaid(pair({ label: 'x"y\nz' }))).toContain(
      '    n1 -->|"x#quot;y<br/>z"| n2',
    );
  });
  it("ラベルが無ければ、アイコンはカタログの名前、無いアイコンは代わりのアイコンの名前、枠は「グループ」", () => {
    const out = toMermaid(
      doc([
        icon("a", 0, 0),
        icon("b", 160, 0, { icon: "nope" }),
        frame("f", 320, 0, 160, 96),
      ]),
    );
    expect(out).toContain('n1["Workers"]');
    expect(out).toContain(`n2["${getIcon("g-cloud")!.label}"]`);
    expect(out).toContain('subgraph n3["グループ"]');
  });
  it("テキストノードは線で繋がっているものだけ出す", () => {
    const out = toMermaid(
      doc(
        [
          text("t1", 0, 0, { label: "繋がる" }),
          text("t2", 0, 160, { label: "単独" }),
          icon("a", 160, 0),
        ],
        [edge("e", "t1", "a")],
      ),
    );
    expect(out).toContain('["繋がる"]');
    expect(out).not.toContain("単独");
  });
  it("ラベルの無いテキストノードは空の文字列", () => {
    const out = toMermaid(
      doc(
        [text("t", 0, 0, { label: "" }), icon("a", 160, 0)],
        [edge("e", "t", "a")],
      ),
    );
    expect(out).toContain('    n1[""]');
  });
  it("入れ子の枠は、いちばん小さい親の枠の中に字下げして出す", () => {
    const out = toMermaid(
      doc([
        frame("O", 0, 0, 640, 320, { label: "O" }),
        frame("I", 32, 32, 320, 192, { label: "I" }),
        icon("a", 96, 96, { label: "A" }),
        icon("b", 480, 96, { label: "B" }),
      ]),
    );
    expect(out).toBe(
      [
        "flowchart LR",
        '    subgraph n1["O"]',
        '        subgraph n2["I"]',
        '            n3["A"]',
        "        end",
        '        n4["B"]',
        "    end",
        "",
      ].join("\n"),
    );
  });
  it("同じ親の中は x の小さい順、x が同じなら y の小さい順", () => {
    const out = toMermaid(
      doc([
        icon("d", 0, 160, { label: "Down" }),
        icon("u", 0, 0, { label: "Up" }),
      ]),
    );
    expect(out).toBe(
      ["flowchart LR", '    n1["Up"]', '    n2["Down"]', ""].join("\n"),
    );
  });
});
