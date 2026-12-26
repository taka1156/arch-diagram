import { describe, expect, it } from "vite-plus/test";
import {
  EXAMPLES,
  FRAME_COLORS,
  bounds,
  buildExportSvg,
  coloredIconSvg,
  drawEdge,
  drawFrame,
  drawLayers,
  drawNode,
  esc,
  exportColorOf,
  filterIdOf,
  getIcon,
  ghColorExport,
  iconOrFallback,
  isDarkHex,
  markerDefs,
  nodeLookup,
  tintDefs,
  tintFilter,
  usedIconIds,
} from "../src/index";
import type {
  DiagramDoc,
  DrawContext,
  FrameNode,
  IconNode,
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
const ctx = (o: Partial<DrawContext> = {}): DrawContext => ({
  export: false,
  hrefOf: (id) => `/i/${id}.svg`,
  ...o,
});
const dataOf = (id: string) => `data:${id}`;
/** 色付けフィルター id の feFlood の属性 */
const floodOf = (defs: string, id: string) =>
  defs.match(new RegExp(`<filter id="${id}"[^]*?<feFlood ([^/]*)/>`))?.[1];

describe("svg: 色と部品", () => {
  it("esc は & < > \" ' を実体参照にし、文字列以外も文字列にする", () => {
    expect(esc(`<a href="x">'&'</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;",
    );
    expect(esc(1)).toBe("1");
  });

  const fallback: Array<[string, string | undefined, string]> = [
    ["undefined", undefined, "g-cloud"],
    ["空文字", "", "g-cloud"],
    ["カタログに無い", "nope", "g-cloud"],
    ["カタログにある", "workers", "workers"],
  ];
  it.each(fallback)("iconOrFallback：%s → %s", (_, id, expected) => {
    expect(iconOrFallback(id).id).toBe(expected);
  });

  it("tintFilter：var(...) は currentColor と style、それ以外は flood-color にエスケープして入れる", () => {
    expect(tintFilter("t", "var(--text)")).toContain(
      'flood-color="currentColor" style="color:var(--text)"',
    );
    expect(tintFilter("t", "#123456")).toContain('flood-color="#123456"');
    expect(tintFilter("t", '"x')).toContain('flood-color="&quot;x"');
    // var( で始まっていても、後ろに HTML が続く値はエスケープする
    expect(
      tintFilter("t", 'var(--x)"/><image onerror="alert(1)"/>'),
    ).not.toContain("<image");
    expect(tintFilter("t", "#123456")).toMatch(/^<filter id="t"/);
  });

  const filters: Array<[string, string, string]> = [
    ["汎用", "g-user", "tint-gen"],
    ["ロゴ（Simple Icons）は1件ずつ", "si-react", "tint-si-react"],
    ["GitHub のロゴ", "gh-github", "tint-logo"],
    ["GitHub のアイコン", "gh-actions", "tint-gh"],
    ["Cloudflare", "workers", "tint-cf"],
  ];
  it.each(filters)("filterIdOf：%s", (_, id, expected) => {
    expect(filterIdOf(getIcon(id)!)).toBe(expected);
  });

  // 明るさ 40 ちょうど（#282828）は係数の小数の誤差で 39.999… になるので、境界の前後 39 と 41 で見る
  const dark: Array<[string, boolean]> = [
    ["#000000", true],
    ["#272727", true],
    ["#292929", false],
    ["#61DAFB", false],
  ];
  it.each(dark)("isDarkHex：%s → %s（明るさ 40 未満が黒）", (hex, expected) => {
    expect(isDarkHex(hex)).toBe(expected);
  });

  it("ghColorExport：auto は固定色、それ以外は指定色", () => {
    expect(
      ghColorExport({ iconColor: "", genericColor: "", ghColor: "auto" }),
    ).toBe("#1f2328");
    expect(
      ghColorExport({ iconColor: "", genericColor: "", ghColor: "#333333" }),
    ).toBe("#333333");
  });

  const s = {
    iconColor: "#111111",
    genericColor: "#222222",
    ghColor: "#333333",
  };
  const colors: Array<[string, string, typeof s, string]> = [
    ["Cloudflare は iconColor", "workers", s, "#111111"],
    ["汎用は genericColor", "g-user", s, "#222222"],
    ["ロゴはブランド色", "si-react", s, "#61DAFB"],
    ["GitHub のロゴは黒", "gh-github", s, "#000000"],
    ["GitHub のアイコンは ghColor", "gh-actions", s, "#333333"],
    [
      "GitHub のアイコンで ghColor が auto",
      "gh-actions",
      { ...s, ghColor: "auto" },
      "#1f2328",
    ],
  ];
  it.each(colors)("exportColorOf：%s", (_, id, st, expected) => {
    expect(exportColorOf(getIcon(id)!, st)).toBe(expected);
  });

  it("tintDefs：画面は CSS 変数、書き出しは固定色", () => {
    const auto = { ...s, ghColor: "auto" };
    const screen = tintDefs(auto, "screen");
    expect(floodOf(screen, "tint-cf")).toBe('flood-color="#111111"');
    expect(floodOf(screen, "tint-gen")).toBe('flood-color="#222222"');
    expect(floodOf(screen, "tint-gh")).toBe(
      'flood-color="currentColor" style="color:var(--text)"',
    );
    expect(floodOf(screen, "tint-logo")).toBe(
      'flood-color="currentColor" style="color:var(--logo)"',
    );
    // ほぼ黒のロゴは画面ではテーマの色、それ以外はブランド色
    expect(floodOf(screen, "tint-si-nextdotjs")).toBe(
      'flood-color="currentColor" style="color:var(--logo)"',
    );
    expect(floodOf(screen, "tint-si-react")).toBe('flood-color="#61DAFB"');

    const exp = tintDefs(auto, "export");
    expect(floodOf(exp, "tint-gh")).toBe('flood-color="#1f2328"');
    expect(floodOf(exp, "tint-logo")).toBe('flood-color="#000000"');
    expect(floodOf(exp, "tint-si-nextdotjs")).toBe('flood-color="#000000"');
  });
  it("tintDefs：ghColor を指定すれば画面でもその色", () => {
    expect(floodOf(tintDefs(s, "screen"), "tint-gh")).toBe(
      'flood-color="#333333"',
    );
  });
});

describe("svg: 枠", () => {
  it("画面・未選択：当たり判定あり、リサイズなし。色・見出しが無ければ既定の色で見出しなし", () => {
    const svg = drawFrame(
      frame("f", 0, 0, 160, 96) as FrameNode,
      ctx({ selectedId: "x" }),
    );
    expect(svg).toContain('class="frame"');
    expect(svg).toContain('class="f-hit"');
    expect(svg).not.toContain("f-resize");
    expect(svg).not.toContain("f-label");
    expect(svg).toContain(`stroke="${FRAME_COLORS[0]}"`);
    expect(svg).toContain('fill="none"');
  });
  it("画面・選択中：リサイズのつまみ。色・塗り・見出しを使う", () => {
    const f = frame("f", 0, 0, 160, 96, {
      label: "L",
      color: "#2563eb",
      fill: true,
    }) as FrameNode;
    const svg = drawFrame(f, ctx({ selectedId: "f" }));
    expect(svg).toContain('class="frame sel"');
    expect(svg).toContain('class="f-resize"');
    expect(svg).toContain('fill="#2563eb"');
    expect(svg).toMatch(
      /<text class="f-label" x="12" y="22" fill="#2563eb">L<\/text>/,
    );
  });
  it("書き出し：選択・当たり判定・リサイズを出さず、見出しに文字の大きさを入れる", () => {
    const f = frame("f", 0, 0, 160, 96, { label: "L" }) as FrameNode;
    const svg = drawFrame(f, ctx({ export: true, selectedId: "f" }));
    expect(svg).toContain('class="frame"');
    expect(svg).not.toContain("f-hit");
    expect(svg).not.toContain("f-resize");
    expect(svg).toContain('font-size="13" font-weight="700"');
  });
});

describe("svg: ノード", () => {
  it("テキスト・画面：背景の箱あり。行ごとに tspan（2行目は 1.35 倍の行送り）", () => {
    const svg = drawNode(text("t", 0, 0, { label: "a\nb" }) as TextNode, ctx());
    expect(svg).toContain('class="node text"');
    expect(svg).toContain('class="t-box"');
    expect(svg).toContain(
      '<tspan x="0" dy="0">a</tspan><tspan x="0" dy="20.25">b</tspan>',
    );
  });
  it("テキスト・書き出し：背景の箱なし、文字色と大きさを入れる", () => {
    const svg = drawNode(text("t", 0, 0) as TextNode, ctx({ export: true }));
    expect(svg).not.toContain("t-box");
    expect(svg).toContain('fill="#1f2328" font-size="15"');
  });

  const classes: Array<[string, Partial<DrawContext>, string]> = [
    ["状態なし", {}, "node icon"],
    [
      "ほかのノードを選択中",
      { selectedId: "b", pendingId: "b", hoverId: "b" },
      "node icon",
    ],
    ["選択中", { selectedId: "a" }, "node icon sel"],
    ["接続の始点", { pendingId: "a" }, "node icon pending"],
    ["ホバー中", { hoverId: "a" }, "node icon hover"],
    [
      "すべて",
      { selectedId: "a", pendingId: "a", hoverId: "a" },
      "node icon sel pending hover",
    ],
    [
      "書き出しは状態を出さない",
      { export: true, selectedId: "a", pendingId: "a", hoverId: "a" },
      "node icon",
    ],
  ];
  it.each(classes)("アイコンの class：%s", (_, o, expected) => {
    expect(drawNode(icon("a", 0, 0) as IconNode, ctx(o))).toContain(
      `class="${expected}"`,
    );
  });

  it("アイコンの画像は hrefOf の URL と系統の色付け。無いアイコンは代わりのアイコン", () => {
    expect(drawNode(icon("a", 0, 0) as IconNode, ctx())).toContain(
      'href="/i/workers.svg" x="-20" y="-20" width="40" height="40" filter="url(#tint-cf)"',
    );
    expect(
      drawNode(icon("a", 0, 0, { icon: "nope" }) as IconNode, ctx()),
    ).toContain(
      'href="/i/g-cloud.svg" x="-20" y="-20" width="40" height="40" filter="url(#tint-gen)"',
    );
  });
  it("アイコンのカードは大きさで変わり、角丸は 1.5 倍で頭打ち", () => {
    expect(
      drawNode(icon("a", 0, 0, { size: "s" }) as IconNode, ctx()),
    ).toContain('x="-24" y="-24" width="48" height="48" rx="9"');
    expect(
      drawNode(icon("a", 0, 0, { size: "xl" }) as IconNode, ctx()),
    ).toContain('x="-64" y="-64" width="128" height="128" rx="18"');
  });
  it("アイコンのラベル：無ければ出さない。書き出しは文字色と大きさを入れる", () => {
    expect(drawNode(icon("a", 0, 0) as IconNode, ctx())).not.toContain(
      "n-label",
    );
    expect(
      drawNode(icon("a", 0, 0, { label: "W" }) as IconNode, ctx()),
    ).toContain(
      '<text class="n-label" text-anchor="middle" y="50"><tspan x="0" dy="0">W</tspan></text>',
    );
    const svg = drawNode(
      icon("a", 0, 0, { label: "W" }) as IconNode,
      ctx({ export: true }),
    );
    expect(svg).toContain(
      '<text class="n-label" text-anchor="middle" y="50" fill="#1f2328" font-size="12">',
    );
    expect(svg).toContain('fill="#ffffff" stroke="#d0d7de"');
  });
});

describe("svg: 線", () => {
  const d = doc([icon("a", 0, 0), icon("b", 200, 0)]);
  const nodeOf = nodeLookup(d);

  it("経路が引けなければ線もラベルも出さない", () => {
    const e = edge("e", "a", "x", { label: "L" });
    expect(drawEdge(e, nodeOf, ctx())).toBe("");
    expect(drawEdge(e, nodeOf, ctx(), "label")).toBe("");
  });
  it("ラベル：無ければ出さない。中点に置き、書き出しは板を白で塗る", () => {
    expect(drawEdge(edge("e", "a", "b"), nodeOf, ctx(), "label")).toBe("");
    const screen = drawEdge(
      edge("e", "a", "b", { label: "L" }),
      nodeOf,
      ctx(),
      "label",
    );
    expect(screen).toMatch(
      /^<g transform="translate\(100 0\)"><rect class="e-plate"[^>]*rx="4"\/>/,
    );
    const exp = drawEdge(
      edge("e", "a", "b", { label: "L" }),
      nodeOf,
      ctx({ export: true }),
      "label",
    );
    expect(exp).toContain('rx="4" fill="#ffffff"/>');
    expect(exp).toContain('fill="#1f2328" font-size="11"');
  });

  const lines: Array<
    [
      string,
      Record<string, unknown>,
      Partial<DrawContext>,
      Array<string>,
      Array<string>,
    ]
  > = [
    [
      "矢印の省略は終点だけ",
      {},
      {},
      ['class="edge"', 'marker-end="url(#arrow)"', 'class="e-hit"'],
      ["marker-start", "stroke-dasharray"],
    ],
    ["矢印なし", { arrow: "none" }, {}, [], ["marker-end", "marker-start"]],
    [
      "両方の矢印",
      { arrow: "both" },
      {},
      ['marker-end="url(#arrow)"', 'marker-start="url(#arrow)"'],
      [],
    ],
    ["破線", { style: "dashed" }, {}, ['stroke-dasharray="7 5"'], []],
    [
      "選択中は選択色の矢印",
      { arrow: "both" },
      { selectedId: "e" },
      [
        'class="edge sel"',
        'marker-end="url(#arrowSel)"',
        'marker-start="url(#arrowSel)"',
      ],
      [],
    ],
    [
      "書き出しは選択・当たり判定なし、線の色を入れる",
      {},
      { export: true, selectedId: "e" },
      ['class="edge"', 'marker-end="url(#arrow)"', 'stroke="#57606a"'],
      ["e-hit", "arrowSel"],
    ],
  ];
  it.each(lines)("線：%s", (_, extra, o, has, hasNot) => {
    const svg = drawEdge(edge("e", "a", "b", extra), nodeOf, ctx(o));
    for (const x of has) {
      expect(svg).toContain(x);
    }
    for (const x of hasNot) {
      expect(svg).not.toContain(x);
    }
  });

  it("矢印の定義：書き出しは1つで色つき、画面は通常と選択の2つ", () => {
    const exp = markerDefs(true);
    expect(exp.match(/<marker /g)).toHaveLength(1);
    expect(exp).toContain('fill="#57606a"');
    const screen = markerDefs(false);
    expect(screen).toContain('id="arrow"');
    expect(screen).toContain('id="arrowSel"');
    expect(screen).not.toContain("fill=");
  });
});

describe("svg: 図全体", () => {
  it("drawLayers：枠は大きい順、線はすべての線のあとにラベル、ノードは枠を含めない", () => {
    const d = doc(
      [
        frame("s", 0, 0, 96, 64),
        icon("a", 0, 0),
        frame("B", 0, 0, 320, 192),
        icon("b", 200, 0),
      ],
      [
        edge("e1", "a", "b", { label: "x" }),
        edge("e2", "b", "a", { label: "y" }),
      ],
    );
    const l = drawLayers(d, ctx());
    expect([...l.frames.matchAll(/data-id="(\w+)"/g)].map((m) => m[1])).toEqual(
      ["B", "s"],
    );
    expect(l.edges.lastIndexOf('class="e-line"')).toBeLessThan(
      l.edges.indexOf('class="e-plate"'),
    );
    expect(l.edges.match(/class="e-plate"/g)).toHaveLength(2);
    expect([...l.nodes.matchAll(/data-id="(\w+)"/g)].map((m) => m[1])).toEqual([
      "a",
      "b",
    ]);
  });
  it("usedIconIds：アイコンノードだけ、無いアイコンは代わりのアイコン", () => {
    const d = doc([
      icon("a", 0, 0),
      icon("b", 160, 0, { icon: "nope" }),
      text("t", 0, 160),
    ]);
    expect(usedIconIds(d)).toEqual(["workers", "g-cloud"]);
  });
  it("coloredIconSvg：書き出し色で塗り、大きさは既定 48", () => {
    const svg = coloredIconSvg("nope", "data:x", {
      iconColor: "#111111",
      genericColor: "#222222",
      ghColor: "auto",
    });
    expect(svg).toContain('width="48" height="48" viewBox="0 0 48 48"');
    expect(svg).toContain('flood-color="#222222"');
    expect(svg).toContain('href="data:x"');
    expect(
      coloredIconSvg(
        "workers",
        "data:x",
        { iconColor: "#111111", genericColor: "", ghColor: "auto" },
        24,
      ),
    ).toContain('width="24" height="24"');
  });
});

describe("svg: 書き出し", () => {
  const ex = EXAMPLES[0].diagram.doc;
  it("書き出し SVG は全体範囲＋余白の大きさで、出典が入る", () => {
    const b = bounds(ex)!;
    const { svg, w, h } = buildExportSvg(ex, { dataOf });
    expect(w).toBe(Math.ceil(Math.max(b.w + 64, w)));
    expect(h).toBeGreaterThan(b.h + 64);
    expect(svg).toContain("<desc>Cloudflare icons");
    expect(svg).toContain('href="data:workers"');
    expect(svg.match(/class="node icon"/g)).toHaveLength(5);
  });
  it("credit: false なら出典を入れない", () => {
    expect(
      buildExportSvg(ex, { dataOf, settings: { credit: false } }).svg,
    ).not.toContain("<desc>");
  });
  it("空の図は書き出せない", () => {
    expect(() => buildExportSvg(doc([]), { dataOf })).toThrow("図が空です");
  });
  it('出典が複数なら1素材1行で、1行目だけ "Icons: " を付ける', () => {
    const d = doc([icon("a", 0, 0), icon("b", 160, 0, { icon: "gh-actions" })]);
    const { svg } = buildExportSvg(d, { dataOf });
    expect(svg).toContain(
      ">Icons: Cloudflare Developer Documentation (CC BY 4.0, recolored)</text>",
    );
    expect(svg).toContain(">GitHub Octicons (MIT)</text>");
  });
});
