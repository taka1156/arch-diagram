import { describe, expect, it } from "vite-plus/test";
import {
  ICONS,
  OCTICONS_ALL_CATEGORY,
  categories,
  creditLine,
  creditsFor,
  genericSvg,
  getIcon,
  hasIcon,
  iconLicense,
  searchCatalog,
  suggestIcons,
  tintGroup,
} from "../src/index";

describe("catalog", () => {
  it("既存エディターの ICONS と同じ件数（Cloudflare 60・GitHub 16・ロゴ 34・Octicons 408・汎用 8）", () => {
    expect(ICONS).toHaveLength(526);
    expect(new Set(ICONS.map((i) => i.id)).size).toBe(526);
    expect(
      categories().find((c) => c.category === OCTICONS_ALL_CATEGORY)?.count,
    ).toBe(408);
  });
  it("汎用以外はファイルを持ち、汎用は SVG を持つ", () => {
    for (const ic of ICONS) {
      expect(ic.family === "generic" ? !!ic.svg : !!ic.file).toBe(true);
    }
  });
  it("既定では Octicons 全件を返さない。検索・指定すれば返す", () => {
    expect(
      searchCatalog().some((i) => i.category === OCTICONS_ALL_CATEGORY),
    ).toBe(false);
    expect(searchCatalog({ includeAllOcticons: true })).toHaveLength(526);
    expect(searchCatalog({ query: "database" }).map((i) => i.id)).toContain(
      "oct-database",
    );
    expect(searchCatalog({ family: "cloudflare" })).toHaveLength(60);
    expect(searchCatalog({ category: "AI" }).map((i) => i.id)).toContain(
      "workers-ai",
    );
  });
  it("カタログの項目に画像・パスを含めない", () => {
    for (const it0 of searchCatalog({ includeAllOcticons: true })) {
      expect(it0).not.toHaveProperty("file");
      expect(it0).not.toHaveProperty("svg");
    }
  });
  it("ライセンス：Vue.js は注意つき", () => {
    expect(iconLicense(getIcon("si-vuedotjs")!)).toMatchObject({
      license: "CC-BY-NC-SA-4.0",
      attributionRequired: true,
    });
    expect(searchCatalog({ query: "vue" })[0]).toHaveProperty("note");
    expect(iconLicense(getIcon("workers")!).license).toBe("CC-BY-4.0");
    expect(iconLicense(getIcon("si-deno")!).license).toBe("MIT");
  });
  it("近い候補", () => {
    expect(suggestIcons("worker")).toContain("workers");
    expect(suggestIcons("github")[0]).toBe("gh-github");
    expect(suggestIcons("")).toEqual([]);
  });
});

describe("catalog: 系統とライセンス", () => {
  const licenses: Array<[string, string, string, boolean]> = [
    ["Cloudflare", "workers", "CC-BY-4.0", true],
    ["Octicons", "gh-actions", "MIT", false],
    ["汎用", "g-user", "none", false],
    ["Yarn は出典が必要", "si-yarn", "CC-BY-4.0", true],
    ["Storybook は MIT", "si-storybook", "MIT", false],
    ["そのほかのロゴは CC0", "si-react", "CC0-1.0", false],
  ];
  it.each(licenses)(
    "iconLicense：%s",
    (_, id, license, attributionRequired) => {
      expect(iconLicense(getIcon(id)!)).toEqual({
        license,
        attributionRequired,
      });
    },
  );

  const groups: Array<[string, string]> = [
    ["workers", "cf"],
    ["gh-actions", "gh"],
    ["si-react", "brand"],
    ["g-user", "gen"],
  ];
  it.each(groups)("tintGroup：%s → %s", (id, group) => {
    expect(tintGroup(getIcon(id)!)).toBe(group);
  });

  it("hasIcon / getIcon は ID の有無で分かれる", () => {
    expect(hasIcon("workers")).toBe(true);
    expect(hasIcon("nope")).toBe(false);
    expect(getIcon("nope")).toBeUndefined();
  });
  it("genericSvg は 48×48 の SVG で本体を包む", () => {
    expect(genericSvg("<path/>")).toMatch(
      /^<svg [^>]*viewBox="0 0 48 48"[^>]*><path\/><\/svg>$/,
    );
  });
  it("categories の件数の合計は全件数", () => {
    expect(categories().reduce((s, c) => s + c.count, 0)).toBe(ICONS.length);
  });
});

describe("catalog: 検索", () => {
  it("空白だけの query は指定なしと同じ（Octicons 全件を含めない）", () => {
    expect(searchCatalog({ query: "   " })).toEqual(searchCatalog());
  });
  it("category に「Octicons（すべて）」を指定すると Octicons 全件を返す", () => {
    expect(searchCatalog({ category: OCTICONS_ALL_CATEGORY })).toHaveLength(
      408,
    );
  });
  it("query は大文字小文字を区別せず、キーワードにも当たる", () => {
    expect(searchCatalog({ query: "DATABASE" }).map((i) => i.id)).toContain(
      "oct-database",
    );
    const kw = ICONS.find(
      (ic) =>
        ic.keywords && !ic.id.includes(ic.keywords.split(" ")[0].toLowerCase()),
    )!;
    const word = kw.keywords!.split(" ")[0];
    expect(searchCatalog({ query: word }).map((i) => i.id)).toContain(kw.id);
  });
  it("family と category が食い違えば 0 件", () => {
    expect(searchCatalog({ family: "generic", category: "AI" })).toEqual([]);
  });
  it("注意書き（note）は Vue.js だけに付く", () => {
    const withNote = searchCatalog({ includeAllOcticons: true }).filter(
      (i) => "note" in i,
    );
    expect(withNote.map((i) => i.id)).toEqual(["si-vuedotjs"]);
  });
});

describe("catalog: 近い候補", () => {
  it("完全に一致する ID が先頭", () => {
    expect(suggestIcons("workers")[0]).toBe("workers");
  });
  it("大文字小文字を区別せず、limit 件まで", () => {
    expect(suggestIcons("WORKERS", 1)).toEqual(["workers"]);
  });
  it("接頭辞（si- など）だけの入力は候補なし", () => {
    expect(suggestIcons("si-")).toEqual([]);
  });
  it("どれとも遠い入力は候補なし", () => {
    expect(suggestIcons("q".repeat(44))).toEqual([]);
  });
});

describe("出典", () => {
  it("出典は使ったアイコンの素材だけ（Vue・Yarn は個別に追加）", () => {
    expect(creditsFor(["workers"]).map((c) => c.short)).toEqual([
      "Cloudflare Developer Documentation (CC BY 4.0, recolored)",
    ]);
    expect(creditsFor(["g-user"])).toEqual([]);
    expect(
      creditsFor(["si-vuedotjs", "gh-actions"]).map((c) => c.short),
    ).toEqual([
      "GitHub Octicons (MIT)",
      "Simple Icons (CC0)",
      "Vue.js logo: vuejs/art (CC BY-NC-SA 4.0)",
    ]);
  });
  it("カタログに無い ID は無視し、Yarn はロゴの出典に加えて個別の出典", () => {
    expect(creditsFor(["nope"])).toEqual([]);
    expect(creditsFor(["si-yarn"]).map((c) => c.short)).toEqual([
      "Simple Icons (CC0)",
      "Yarn logo: yarnpkg/assets (CC BY 4.0)",
    ]);
  });
  it('creditLine：出典が無ければ空、あれば "Icons: " に続けて " / " でつなぐ', () => {
    expect(creditLine([])).toBe("");
    expect(creditLine(creditsFor(["workers", "gh-actions"]))).toBe(
      "Icons: Cloudflare Developer Documentation (CC BY 4.0, recolored) / GitHub Octicons (MIT)",
    );
  });
});
