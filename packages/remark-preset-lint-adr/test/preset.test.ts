import { remark } from "remark";
import { describe, expect, it } from "vite-plus/test";
import preset, {
  remarkLintAdrDecision,
  remarkLintAdrSections,
} from "../src/index.js";

const lint = async (md: string): Promise<Array<string>> =>
  (await remark().use(preset).process(md)).messages.map((m) => m.reason);

const parts = {
  meta: "---\nstatus: 採用\ndate: 2026-12-26\n---\n",
  title: "# 図はD1に保存する",
  context: "## 状況\n\n保存先を決める必要がある。",
  options: "## 検討した案\n\n* D1：Cloudflare 内で完結する\n* Neon",
  decision:
    "## 決定\n\n選んだ案: 「D1」。理由: Cloudflare 内で完結するため。\n\n* 1枚を1行にする",
  result: "## 結果\n\n* 依存が増える",
};
/** 正しい ADR の一部を差し替える。空文字にすると、その部分を除く */
const adr = (over: Partial<typeof parts> = {}): string =>
  Object.values({ ...parts, ...over })
    .filter(Boolean)
    .join("\n\n") + "\n";

describe("プリセット", () => {
  it("正しい ADR は指摘なし（front matter があっても無くても）", async () => {
    expect(await lint(adr())).toEqual([]);
    expect(await lint(adr({ meta: "" }))).toEqual([]);
  });
  it("箇条書きが * でない・タイトルが2つあると指摘する", async () => {
    expect(
      await lint(adr({ result: "## 結果\n\n- 依存が増える" })),
    ).toHaveLength(1);
    expect(
      await lint(
        adr({ result: "## 結果\n\n* 依存が増える\n\n# もう1つ\n\n本文" }),
      ),
    ).toHaveLength(1);
  });
});

describe("adr-sections", () => {
  const table: Array<[string, Partial<typeof parts>, Array<string>]> = [
    [
      "タイトルが無い",
      { title: "" },
      ["最初の見出しは、タイトル（`# `）にしてください"],
    ],
    ["節が無い", { result: "" }, ["「結果」の節がありません"]],
    ["節が空", { result: "## 結果" }, ["「結果」の中身がありません"]],
    [
      "コメントだけの節",
      { result: "## 結果\n\n<!-- あとで書く -->" },
      ["「結果」の中身がありません"],
    ],
    [
      "決めていない節",
      { result: `${parts.result}\n\n## 補足\n\n本文` },
      [
        "「補足」は決められた節ではありません（使えるのは 状況・検討した案・決定・結果）",
      ],
    ],
    [
      "同じ節が2つ",
      { result: `${parts.result}\n\n${parts.result}` },
      ["「結果」が2回以上あります"],
    ],
    [
      "順番が違う",
      { context: parts.options, options: parts.context },
      ["「状況」は「検討した案」より前に置いてください"],
    ],
    [
      "階層が違う",
      { result: "### 結果\n\n* 依存が増える" },
      ["「結果」は `## ` の見出しにしてください"],
    ],
  ];
  it.each(table)("%s", async (_, over, expected) => {
    expect(await lint(adr(over))).toEqual(expected);
  });
  it("下の階層の見出しだけでも、中身があるとみなす。その見出しが空なら指摘する", async () => {
    expect(
      await lint(adr({ result: "## 結果\n\n### 良い点\n\n* 速い" })),
    ).toEqual([]);
    expect(await lint(adr({ result: "## 結果\n\n### 良い点" }))).toEqual([
      "「良い点」の中身がありません",
    ]);
  });
  it("見出しが1つも無い", async () => {
    expect(await lint("本文だけ\n")).toHaveLength(5);
  });
  it("節の名前と、省略できる節を設定で変えられる", async () => {
    const sections = [{ title: "Context" }, { title: "More", required: false }];
    const run = async (md: string) =>
      (
        await remark().use(remarkLintAdrSections, { sections }).process(md)
      ).messages.map((m) => m.reason);
    expect(await run("# T\n\n## Context\n\nx\n")).toEqual([]);
    expect(await run("# T\n\n## More\n\nx\n")).toEqual([
      "「Context」の節がありません",
    ]);
  });
});

describe("adr-decision", () => {
  const start = "「決定」は「選んだ案: 「…」。理由: …」で始めてください";
  const table: Array<[string, Partial<typeof parts>, Array<string>]> = [
    ["選んだ案が無い", { decision: "## 決定\n\nD1 に保存する。" }, [start]],
    ["理由が無い", { decision: "## 決定\n\n選んだ案: 「D1」。" }, [start]],
    ["理由が空", { decision: "## 決定\n\n選んだ案: 「D1」。理由:" }, [start]],
    [
      "先にほかの文がある",
      { decision: "## 決定\n\n話し合った。\n\n選んだ案: 「D1」。理由: 速い。" },
      [start],
    ],
    [
      "箇条書きで始まる",
      { decision: "## 決定\n\n* 選んだ案: 「D1」。理由: 速い。" },
      [start],
    ],
    [
      "選んだ案が一覧に無い",
      { decision: "## 決定\n\n選んだ案: 「KV」。理由: 速い。" },
      ["選んだ案「KV」が「検討した案」の一覧にありません"],
    ],
    [
      "案が箇条書きでない",
      { options: "## 検討した案\n\nD1 と Neon" },
      ["「検討した案」に、案を箇条書きで並べてください"],
    ],
    [
      "案が1つだけで、断り書きが無い",
      { options: "## 検討した案\n\n* D1" },
      [
        "「検討した案」の案が1つだけです。ほかの案を足すか、「ほかの案は比較していない」と書いてください",
      ],
    ],
  ];
  it.each(table)("%s", async (_, over, expected) => {
    expect(await lint(adr(over))).toEqual(expected);
  });
  it("案が1つでも、断り書きがあればよい", async () => {
    expect(
      await lint(
        adr({ options: "## 検討した案\n\n* D1\n\nほかの案は比較していない。" }),
      ),
    ).toEqual([]);
  });
  it("全角のコロンと、装飾の付いた案の名前も読める", async () => {
    expect(
      await lint(
        adr({
          options: "## 検討した案\n\n* **`D1`**：速い\n* Neon",
          decision: "## 決定\n\n選んだ案：「`D1`」。理由：速い。",
        }),
      ),
    ).toEqual([]);
  });
  it("節の名前と書き出しを設定で変えられる", async () => {
    const options = {
      optionsSection: "Considered Options",
      decisionSection: "Decision Outcome",
      statement: /^Chosen option: "(?<option>.+?)", because (?<reason>.+)$/s,
    };
    const run = async (md: string) =>
      (
        await remark().use(remarkLintAdrDecision, options).process(md)
      ).messages.map((m) => m.reason);
    const md = (chosen: string) =>
      `## Considered Options\n\n* A\n* B\n\n## Decision Outcome\n\nChosen option: "${chosen}", because x.\n`;
    expect(await run(md("A"))).toEqual([]);
    expect(await run(md("C"))).toHaveLength(1);
  });
});
