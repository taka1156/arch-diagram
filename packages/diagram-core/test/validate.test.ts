import { describe, expect, it } from "vite-plus/test";
import { EXAMPLES, hasStructureIssues, validate } from "../src/index";
import type { IssueCode } from "../src/index";
import {
  edge,
  file,
  frame,
  icon,
  okPair,
  rawFile,
  text,
} from "./fixtures/build";

const codes = (input: unknown, opts = {}) =>
  validate(input, opts).issues.map((i) => i.code);

describe("validate: 合格", () => {
  it("最小の正しい図は ok", () => {
    const r = validate(okPair());
    expect(r.issues).toEqual([]);
    expect(r.ok).toBe(true);
  });
  it("JSON 文字列でも受け付ける", () => {
    expect(validate(JSON.stringify(okPair())).ok).toBe(true);
  });
  it("JSON 書き出し形式（app / settings 付き）と localStorage 形式（view 付き）も ok", () => {
    expect(
      validate({
        ...okPair(),
        app: "cf_diagram",
        settings: { iconColor: "#000000" },
      }).ok,
    ).toBe(true);
    expect(validate({ ...okPair(), view: { x: 0, y: 0, k: 1 } }).ok).toBe(true);
  });
  it("空の図は ok", () => {
    expect(validate(file([])).ok).toBe(true);
  });
  it.each(EXAMPLES.map((x) => [x.id, x] as const))(
    "作例 %s は validate を通る",
    (_, ex) => {
      expect(validate(ex.diagram).issues).toEqual([]);
    },
  );
});

// ルートの判定（分岐をすべて通す）
describe("validate: ルート", () => {
  const table: Array<[string, unknown, IssueCode]> = [
    ["壊れた JSON 文字列", "{", "JSON_PARSE_ERROR"],
    ["null", null, "ROOT_INVALID"],
    ["配列", [], "ROOT_INVALID"],
    [
      "doc が無い（nodes を直に置いた）",
      { v: 1, nodes: [], edges: [] },
      "ROOT_INVALID",
    ],
    ["doc が無い（何も無い）", { v: 1 }, "ROOT_INVALID"],
    ["v が無い", { doc: { nodes: [], edges: [] } }, "VERSION_UNSUPPORTED"],
    ["v が 2", { v: 2, doc: { nodes: [], edges: [] } }, "VERSION_UNSUPPORTED"],
    [
      "v が文字列",
      { v: "1", doc: { nodes: [], edges: [] } },
      "VERSION_UNSUPPORTED",
    ],
    ["doc が配列", { v: 1, doc: [] }, "ROOT_INVALID"],
    ["nodes が無い", { v: 1, doc: { edges: [] } }, "FIELD_MISSING"],
    [
      "nodes が配列でない",
      { v: 1, doc: { nodes: {}, edges: [] } },
      "FIELD_INVALID",
    ],
    ["edges が無い", { v: 1, doc: { nodes: [] } }, "FIELD_MISSING"],
    [
      "edges が配列でない",
      { v: 1, doc: { nodes: [], edges: "x" } },
      "FIELD_INVALID",
    ],
  ];
  it.each(table)("%s → %s", (_, input, code) => {
    const r = validate(input);
    expect(r.ok).toBe(false);
    expect(r.usable).toBeNull();
    expect(r.issues.map((i) => i.code)).toEqual([code]);
  });
  it("app が違う・settings がオブジェクトでない・余計な項目 → 続けて検査する", () => {
    expect(codes({ ...okPair(), app: "x" })).toEqual(["FIELD_INVALID"]);
    expect(codes({ ...okPair(), settings: 1 })).toEqual(["FIELD_INVALID"]);
    expect(codes({ ...okPair(), extra: 1 })).toEqual(["FIELD_UNKNOWN"]);
    expect(codes({ v: 1, doc: { nodes: [], edges: [], x: 1 } })).toEqual([
      "FIELD_UNKNOWN",
    ]);
  });
});

describe("validate: 設定の色", () => {
  const evil = 'var(--x)"/><image href="x" onerror="alert(1)"/>';
  it("#rrggbb と、ghColor の auto は ok", () => {
    const settings = {
      iconColor: "#F38020",
      genericColor: "#57606a",
      ghColor: "auto",
      credit: false,
    };
    const r = validate({ ...okPair(), settings });
    expect(r.issues).toEqual([]);
    expect(r.usable!.settings).toEqual(settings);
    expect(validate({ ...okPair(), settings: { ghColor: "#333333" } }).ok).toBe(
      true,
    );
  });
  const bad: Array<[string, string, unknown]> = [
    ["iconColor に HTML", "iconColor", evil],
    ["genericColor に HTML", "genericColor", evil],
    ["ghColor に HTML", "ghColor", evil],
    ["iconColor に auto", "iconColor", "auto"],
    ["文字列でない", "iconColor", 1],
    ["null", "ghColor", null],
  ];
  it.each(bad)("%s → その色だけ除いて知らせる", (_, key, value) => {
    const r = validate({
      ...okPair(),
      settings: { credit: false, [key]: value },
    });
    expect(r.issues).toMatchObject([
      { code: "FIELD_INVALID", path: `$.settings.${key}` },
    ]);
    expect(r.usable!.settings).toEqual({ credit: false });
  });
});

describe("validate: ノードの構造", () => {
  const table: Array<[string, unknown, Array<IssueCode>]> = [
    ["オブジェクトでない", "a", ["FIELD_INVALID"]],
    [
      "id が無い",
      { type: "icon", icon: "workers", x: 0, y: 0 },
      ["FIELD_MISSING"],
    ],
    [
      "id が空",
      { id: "", type: "icon", icon: "workers", x: 0, y: 0 },
      ["FIELD_INVALID"],
    ],
    ["type が無い", { id: "n", x: 0, y: 0 }, ["FIELD_MISSING"]],
    [
      "type が不正",
      { id: "n", type: "box", x: 0, y: 0 },
      ["NODE_TYPE_INVALID"],
    ],
    ["x が無い", { id: "n", type: "text", y: 0 }, ["FIELD_MISSING"]],
    [
      "y が数値でない",
      { id: "n", type: "text", x: 0, y: "0" },
      ["FIELD_INVALID"],
    ],
    [
      "x が NaN 相当（Infinity）",
      { id: "n", type: "text", x: Infinity, y: 0 },
      ["FIELD_INVALID"],
    ],
    [
      "label が文字列でない",
      { id: "n", type: "text", label: 1, x: 0, y: 0 },
      ["FIELD_INVALID"],
    ],
    ["icon が無い", { id: "n", type: "icon", x: 0, y: 0 }, ["FIELD_MISSING"]],
    [
      "icon が空文字",
      { id: "n", type: "icon", icon: "", x: 0, y: 0 },
      ["FIELD_MISSING"],
    ],
    [
      "icon が文字列でない",
      { id: "n", type: "icon", icon: 1, x: 0, y: 0 },
      ["FIELD_INVALID"],
    ],
    [
      "icon がカタログに無い",
      { id: "n", type: "icon", icon: "lambda", x: 0, y: 0 },
      ["ICON_UNKNOWN"],
    ],
    [
      "icon の size が不正",
      { id: "n", type: "icon", icon: "r2", size: "xxl", x: 0, y: 0 },
      ["FIELD_INVALID"],
    ],
    [
      "text の size に xl は使えない",
      { id: "n", type: "text", size: "xl", x: 0, y: 0 },
      ["FIELD_INVALID"],
    ],
    [
      "frame の w が無い",
      { id: "n", type: "frame", x: 0, y: 0, h: 96 },
      ["FIELD_MISSING"],
    ],
    [
      "frame の h が数値でない",
      { id: "n", type: "frame", x: 0, y: 0, w: 96, h: "a" },
      ["FIELD_INVALID"],
    ],
    [
      "frame の color が #rrggbb でない",
      { id: "n", type: "frame", x: 0, y: 0, w: 96, h: 64, color: "red" },
      ["FIELD_INVALID"],
    ],
    [
      "frame の fill が真偽値でない",
      { id: "n", type: "frame", x: 0, y: 0, w: 96, h: 64, fill: 1 },
      ["FIELD_INVALID"],
    ],
    [
      "icon に余計な項目",
      { id: "n", type: "icon", icon: "r2", x: 0, y: 0, w: 10 },
      ["FIELD_UNKNOWN"],
    ],
  ];
  it.each(table)("%s", (_, node, expected) => {
    expect(codes(rawFile([node]))).toEqual(expected);
  });

  it("FIELD_UNKNOWN だけのノードは usable に残し、それ以外は落とす", () => {
    const r = validate(
      rawFile([
        { id: "a", type: "icon", icon: "r2", x: 0, y: 0, w: 1 },
        { id: "b", type: "icon", x: 160, y: 0 },
      ]),
    );
    expect(r.usable!.doc.nodes.map((n) => n.id)).toEqual(["a"]);
  });
  it("存在しないアイコンには近い候補を出す", () => {
    const r = validate(
      file([{ id: "n", type: "icon", icon: "worker", x: 0, y: 0 }]),
    );
    expect(r.issues[0].message).toContain("workers");
    expect(r.issues[0].nodeId).toBe("n");
    expect(r.issues[0].path).toBe("doc.nodes[0].icon");
  });
});

describe("validate: エッジの構造", () => {
  const nodes = [
    icon("a", 0, 0),
    icon("b", 160, 0),
    frame("f", -64, 160, 320, 160),
  ];
  const table: Array<[string, unknown, Array<IssueCode>]> = [
    ["オブジェクトでない", 1, ["FIELD_INVALID"]],
    ["id が無い", { from: "a", to: "b" }, ["FIELD_MISSING"]],
    ["id が空", { id: "", from: "a", to: "b" }, ["FIELD_INVALID"]],
    ["from が無い", { id: "e", to: "b" }, ["FIELD_MISSING"]],
    ["to が文字列でない", { id: "e", from: "a", to: 2 }, ["FIELD_INVALID"]],
    [
      "label が文字列でない",
      { id: "e", from: "a", to: "b", label: 1 },
      ["FIELD_INVALID"],
    ],
    [
      "style が不正",
      { id: "e", from: "a", to: "b", style: "dotted" },
      ["FIELD_INVALID"],
    ],
    [
      "arrow が不正",
      { id: "e", from: "a", to: "b", arrow: "start" },
      ["FIELD_INVALID"],
    ],
    [
      "route が不正",
      { id: "e", from: "a", to: "b", route: "curve" },
      ["FIELD_INVALID"],
    ],
    [
      "余計な項目",
      { id: "e", from: "a", to: "b", color: "#000000" },
      ["FIELD_UNKNOWN"],
    ],
    [
      "from のノードが無い",
      { id: "e", from: "x", to: "b" },
      ["EDGE_ENDPOINT_MISSING"],
    ],
    [
      "from も to も無い",
      { id: "e", from: "x", to: "y" },
      ["EDGE_ENDPOINT_MISSING", "EDGE_ENDPOINT_MISSING"],
    ],
    ["to が枠", { id: "e", from: "a", to: "f" }, ["EDGE_ENDPOINT_FRAME"]],
    ["自分自身へ", { id: "e", from: "a", to: "a" }, ["EDGE_SELF_LOOP"]],
  ];
  it.each(table)("%s", (_, e, expected) => {
    expect(codes(rawFile(nodes, [e]))).toEqual(expected);
  });
  it("同じ向きの重複は EDGE_DUPLICATE、逆向きは可", () => {
    expect(
      codes(file(nodes, [edge("e1", "a", "b"), edge("e2", "a", "b")])),
    ).toEqual(["EDGE_DUPLICATE"]);
    expect(
      codes(file(nodes, [edge("e1", "a", "b"), edge("e2", "b", "a")])),
    ).toEqual([]);
  });
  it("接続先のノード自体が壊れているときは EDGE_ENDPOINT_INVALID（ノード側を直せば解消）", () => {
    const r = validate(
      file(
        [
          { id: "a", type: "icon", icon: "nope", x: 0, y: 0 },
          icon("b", 160, 0),
        ],
        [edge("e", "a", "b")],
      ),
    );
    expect(r.issues.map((i) => i.code)).toEqual([
      "ICON_UNKNOWN",
      "EDGE_ENDPOINT_INVALID",
    ]);
    expect(r.issues[1].message).toContain("エッジ側は直さなくてよい");
  });
  it("接続先の無いエッジを黙って捨てず、usable から外して issue にする", () => {
    const r = validate(
      file(nodes, [edge("e1", "a", "b"), edge("e2", "a", "zz")]),
    );
    expect(r.usable!.doc.edges.map((e) => e.id)).toEqual(["e1"]);
    expect(r.issues).toMatchObject([
      { code: "EDGE_ENDPOINT_MISSING", edgeId: "e2", path: "doc.edges[1].to" },
    ]);
  });
});

describe("validate: ID", () => {
  it("ノードID重複・エッジID重複・ノードとエッジの衝突", () => {
    expect(codes(file([icon("a", 0, 0), icon("a", 160, 0)]))).toEqual([
      "NODE_ID_DUPLICATE",
    ]);
    expect(
      codes(
        file(
          [icon("a", 0, 0), icon("b", 160, 0)],
          [edge("e", "a", "b"), edge("e", "b", "a")],
        ),
      ),
    ).toEqual(["EDGE_ID_DUPLICATE"]);
    expect(
      codes(file([icon("a", 0, 0), icon("b", 160, 0)], [edge("a", "a", "b")])),
    ).toEqual(["ID_CONFLICT"]);
  });
});

describe("validate: グリッドと枠の大きさ", () => {
  const table: Array<[string, Array<unknown>, Array<IssueCode>]> = [
    ["x がグリッド外", [icon("a", 8, 0)], ["OFF_GRID"]],
    ["x と y がグリッド外", [icon("a", 8, 8)], ["OFF_GRID", "OFF_GRID"]],
    ["負のグリッド座標は可", [icon("a", -160, -32)], []],
    ["枠の w がグリッド外", [frame("f", 0, 0, 100, 64)], ["OFF_GRID"]],
    ["枠の w が最小未満", [frame("f", 0, 0, 80, 64)], ["FRAME_TOO_SMALL"]],
    ["枠の h が最小未満", [frame("f", 0, 0, 96, 48)], ["FRAME_TOO_SMALL"]],
    ["枠の w・h がちょうど最小は可", [frame("f", 0, 0, 96, 64)], []],
  ];
  it.each(table)("%s", (_, nodes, expected) => {
    expect(codes(rawFile(nodes))).toEqual(expected);
  });
  it("提案する値は最寄りのグリッド", () => {
    expect(validate(file([icon("a", 130, 0)])).issues[0].message).toContain(
      "128 にしてください",
    );
  });
});

describe("validate: 間隔と余白", () => {
  it("アイコンどうしの隙間が 16px 未満なら NODES_TOO_CLOSE（境界値）", () => {
    // アイコンの箱は中心 ±36。中心間 88 → 隙間 16（可）、中心間 80 → 隙間 8（不可）
    expect(codes(file([icon("a", 0, 0), icon("b", 96, 0)]))).toEqual([]);
    expect(codes(file([icon("a", 0, 0), icon("b", 80, 0)]))).toEqual([
      "NODES_TOO_CLOSE",
    ]);
    // 縦：上のアイコンの下端 +34（ラベル無し）、下のアイコンの上端 -36 → 中心間 96 で隙間 26
    expect(codes(file([icon("a", 0, 0), icon("b", 0, 96)]))).toEqual([]);
    expect(codes(file([icon("a", 0, 0), icon("b", 0, 80)]))).toEqual([
      "NODES_TOO_CLOSE",
    ]);
  });
  it("ラベルの幅も含めて判定する", () => {
    const long = { label: "とても長いラベルのアイコンです" };
    expect(codes(file([icon("a", 0, 0, long), icon("b", 128, 0)]))).toEqual([
      "NODES_TOO_CLOSE",
    ]);
  });
  it("テキストノードも対象、枠は対象外", () => {
    expect(codes(file([text("t", 0, 0), icon("b", 48, 0)]))).toEqual([
      "NODES_TOO_CLOSE",
    ]);
    expect(
      codes(file([frame("f", -64, -64, 320, 192), icon("b", 96, 32)])),
    ).toEqual([]);
  });
  it("枠の境界線にかかるノードは NODE_ON_FRAME_BORDER（内側・外側・跨ぎ）", () => {
    const f = frame("f", 0, 0, 320, 192);
    // 内側に 5px 以上余白あり（箱 x:44..116, y:12..98）
    expect(codes(file([f, icon("a", 80, 48)]))).toEqual([]);
    // 左の境界を跨ぐ
    expect(codes(file([f, icon("a", 16, 64)]))).toEqual([
      "NODE_ON_FRAME_BORDER",
    ]);
    // 外側で 5px 未満（箱の右端 -4 → 枠まで 4px）
    expect(codes(file([f, icon("a", -32, 64, { label: "" })]))).toEqual([
      "NODE_ON_FRAME_BORDER",
    ]);
    // 外側で十分離れている
    expect(codes(file([f, icon("a", -64, 64)]))).toEqual([]);
  });
  it("枠どうしの一部重なりは FRAMES_OVERLAP、入れ子と離れた枠は可", () => {
    expect(
      codes(file([frame("f", 0, 0, 320, 192), frame("g", 160, 96, 320, 192)])),
    ).toEqual(["FRAMES_OVERLAP"]);
    expect(
      codes(file([frame("f", 0, 0, 320, 192), frame("g", 32, 48, 160, 96)])),
    ).toEqual([]);
    expect(
      codes(file([frame("f", 0, 0, 160, 96), frame("g", 320, 0, 160, 96)])),
    ).toEqual([]);
  });
  it("枠の見出し：幅に収まらない・ノードとぶつかる", () => {
    expect(
      codes(
        file([
          frame("f", 0, 0, 96, 64, { label: "Cloudflare Workers Platform" }),
        ]),
      ),
    ).toEqual(["FRAME_LABEL_TOO_WIDE"]);
    // 見出しは y:9..25。アイコンの上端が 25+5 より上なら当たる
    const f = frame("f", 0, 0, 320, 192, { label: "Cloudflare" });
    expect(codes(file([f, icon("a", 64, 64)]))).toEqual([
      "FRAME_LABEL_BLOCKED",
    ]);
    expect(codes(file([f, icon("a", 64, 80)]))).toEqual([]);
  });
  it("エッジのラベルがノードに重なると EDGE_LABEL_OVERLAP", () => {
    // 中心間 96 だと線は 24px しかなく、長いラベル板が両端のノードに重なる
    const nodes = [icon("a", 0, 0), icon("b", 96, 0)];
    expect(
      codes(file(nodes, [edge("e", "a", "b", { label: "very long label" })])),
    ).toEqual(["EDGE_LABEL_OVERLAP", "EDGE_LABEL_OVERLAP"]);
    expect(
      codes(
        file(
          [icon("a", 0, 0), icon("b", 240, 0)],
          [edge("e", "a", "b", { label: "HTTPS" })],
        ),
      ),
    ).toEqual([]);
  });
  it("エッジのラベルどうしの重なり", () => {
    const nodes = [icon("a", 0, 0), icon("b", 256, 0)];
    const edges = [
      edge("e1", "a", "b", { label: "x" }),
      edge("e2", "b", "a", { label: "y" }),
    ];
    expect(codes(file(nodes, edges))).toEqual(["EDGE_LABEL_OVERLAP"]);
  });
});

describe("validate: 編集URLの長さとオプション", () => {
  it("上限を超えると EDIT_URL_TOO_LONG", () => {
    expect(codes(okPair(), { maxEditUrlLength: 50 })).toEqual([
      "EDIT_URL_TOO_LONG",
    ]);
    expect(codes(okPair(), { maxEditUrlLength: 10_000 })).toEqual([]);
  });
  it("構造の問題があるときは URL の長さを見ない", () => {
    expect(
      codes(file([icon("a", 0, 0, { icon: "nope" })]), { maxEditUrlLength: 1 }),
    ).toEqual(["ICON_UNKNOWN"]);
  });
  it("layout: false ならレイアウトのルールを見ない", () => {
    expect(
      codes(file([icon("a", 8, 0), icon("b", 16, 0)]), { layout: false }),
    ).toEqual([]);
  });
  it("エラーには安定したコード・種類・対象ID・場所・文言がある", () => {
    const [it0] = validate(file([icon("a", 8, 0)])).issues;
    expect(it0).toEqual({
      code: "OFF_GRID",
      kind: "layout",
      path: "doc.nodes[0].x",
      nodeId: "a",
      message: expect.stringContaining("16 の倍数"),
    });
  });
});

describe("validate: id の無い要素の文言と型の誤り", () => {
  const msgs = (input: unknown) =>
    validate(input).issues.map((i) => [i.code, i.message] as const);
  it("id も type も無いノードは、番号で呼ぶ", () => {
    expect(msgs(rawFile([{ x: 0, y: 0 }]))).toEqual([
      [
        "FIELD_MISSING",
        expect.stringContaining("doc.nodes[0] に id がありません"),
      ],
      [
        "FIELD_MISSING",
        expect.stringContaining("ノード 0 に type がありません"),
      ],
    ]);
  });
  it("id が無く type が不正なノードも、番号で呼ぶ", () => {
    expect(msgs(rawFile([{ type: "box", x: 0, y: 0 }]))[1]).toEqual([
      "NODE_TYPE_INVALID",
      expect.stringContaining('ノード 0 の type "box"'),
    ]);
  });
  it("type が文字列でなければ NODE_TYPE_INVALID", () => {
    expect(codes(rawFile([{ id: "n", type: 1, x: 0, y: 0 }]))).toEqual([
      "NODE_TYPE_INVALID",
    ]);
  });
  it("id の無いエッジは番号で呼ぶ（from が無い・from が文字列でない）", () => {
    const nodes = [icon("a", 0, 0), icon("b", 160, 0)];
    expect(msgs(rawFile(nodes, [{ to: "b" }]))[1]).toEqual([
      "FIELD_MISSING",
      expect.stringContaining("エッジ 0 に from がありません"),
    ]);
    expect(msgs(rawFile(nodes, [{ from: 1, to: "b" }]))[1]).toEqual([
      "FIELD_INVALID",
      expect.stringContaining("エッジ 0 の from はノードの id"),
    ]);
  });
  const unknown: Array<[string, unknown, Array<IssueCode>]> = [
    [
      "text に icon",
      { id: "n", type: "text", x: 0, y: 0, icon: "r2" },
      ["FIELD_UNKNOWN"],
    ],
    [
      "frame に size",
      { id: "n", type: "frame", x: 0, y: 0, w: 96, h: 64, size: "m" },
      ["FIELD_UNKNOWN"],
    ],
    [
      "frame の color が文字列でない",
      { id: "n", type: "frame", x: 0, y: 0, w: 96, h: 64, color: 1 },
      ["FIELD_INVALID"],
    ],
    [
      "text の size は s / m / l なら可",
      { id: "n", type: "text", size: "l", x: 0, y: 0 },
      [],
    ],
  ];
  it.each(unknown)("%s", (_, node, expected) => {
    expect(codes(rawFile([node]))).toEqual(expected);
  });
});

describe("validate: 文言の中の値", () => {
  it("近い候補が無ければ候補を書かない。40 文字を超える文字列は省略する", () => {
    const [i] = validate(
      file([icon("a", 0, 0, { icon: "q".repeat(44) })]),
    ).issues;
    expect(i.code).toBe("ICON_UNKNOWN");
    expect(i.message).not.toContain("近い候補");
    expect(i.message).toContain(`"${"q".repeat(40)}…"`);
  });
  it("40 文字を超える JSON の値も省略する", () => {
    const long = Array.from({ length: 30 }, (_, i) => i);
    expect(validate(rawFile([long])).issues[0].message).toContain(
      `${JSON.stringify(long).slice(0, 40)}…）`,
    );
  });
  it("JSON にできない値（BigInt）は String で表示する", () => {
    expect(validate(rawFile([1n])).issues[0].message).toContain("（値: 1）");
  });
});

describe("validate: 直し方の提案", () => {
  // 後ろのノード b を、隙間 16px に足りない分だけグリッド単位で離す向きに動かす
  const table: Array<[string, [number, number], string]> = [
    ["右にある", [80, 0], '"b" を右へ 16px 以上動かしてください（x を 96 に）'],
    [
      "左にある",
      [-80, 0],
      '"b" を左へ 16px 以上動かしてください（x を -96 に）',
    ],
    ["下にある", [0, 80], '"b" を下へ 16px 以上動かしてください（y を 96 に）'],
    [
      "上にある",
      [0, -80],
      '"b" を上へ 16px 以上動かしてください（y を -96 に）',
    ],
  ];
  it.each(table)("NODES_TOO_CLOSE：b が a の%s", (_, [x, y], hint) => {
    const [i] = validate(file([icon("a", 0, 0), icon("b", x, y)])).issues;
    expect(i.code).toBe("NODES_TOO_CLOSE");
    expect(i.message).toContain(hint);
  });
  it("NODE_ON_FRAME_BORDER：中心が枠の内側なら内側に収める、外側なら離す提案", () => {
    const f = frame("f", 0, 0, 320, 192);
    expect(validate(file([f, icon("a", 16, 64)])).issues[0].message).toContain(
      "枠の内側に収めてください",
    );
    expect(validate(file([f, icon("a", -32, 64)])).issues[0].message).toContain(
      "枠の外に 5px 以上離して置く",
    );
  });
});

describe("validate: usable と構造の問題の有無", () => {
  it("usable は app が cf_diagram のときだけ app を、settings がオブジェクトのときだけ settings を持つ", () => {
    const withBoth = validate({
      ...okPair(),
      app: "cf_diagram",
      settings: { credit: false },
    }).usable!;
    expect(withBoth).toMatchObject({
      app: "cf_diagram",
      settings: { credit: false },
    });
    const without = validate({ ...okPair(), app: "x", settings: 1 }).usable!;
    expect(without).not.toHaveProperty("app");
    expect(without).not.toHaveProperty("settings");
  });
  it("hasStructureIssues：構造の問題があれば true、レイアウトだけなら false", () => {
    expect(
      hasStructureIssues(validate(file([icon("a", 0, 0, { icon: "nope" })]))),
    ).toBe(true);
    expect(hasStructureIssues(validate(file([icon("a", 8, 0)])))).toBe(false);
    expect(hasStructureIssues(validate(okPair()))).toBe(false);
  });
});
