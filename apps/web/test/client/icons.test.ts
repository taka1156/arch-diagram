// @vitest-environment happy-dom
// エディターのアイコン一覧・画像の URL・書き出し用の読み込み・画面の色
import {
  ICONS as CATALOG,
  OCTICONS_ALL_CATEGORY,
} from "@arch-diagram/diagram-core";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { fresh } from "./fixtures/fresh";
import type { Mods } from "./fixtures/fresh";

let m: Mods;
/** happy-dom の窓の操作（URL を変える） */
const setURL = (url: string): void => {
  const api = "happyDOM" in window ? window.happyDOM : undefined;
  if (
    typeof api !== "object" ||
    api === null ||
    !("setURL" in api) ||
    typeof api.setURL !== "function"
  ) {
    throw new Error("happy-dom の環境で動かしてください");
  }
  api.setURL.call(api, url);
};
const href0 = location.href;
const svgResponse = () => Promise.resolve(new Response("<svg/>"));

beforeEach(async () => {
  m = await fresh();
});
afterEach(() => {
  setURL(href0);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("icons: 一覧", () => {
  it("汎用は SVG を持ち URL を持たない。それ以外は URL を持つ", () => {
    expect(m.icons.iconOf("g-user")).toMatchObject({
      generic: true,
      url: undefined,
      group: "gen",
    });
    expect(m.icons.iconOf("g-user")!.svg).toMatch(/^<svg /);
    expect(m.icons.iconOf("workers")).toMatchObject({
      generic: false,
      svg: undefined,
      group: "cf",
    });
    expect(m.icons.iconOf("workers")!.url).toBeTruthy();
    expect(m.icons.iconOf("nope")).toBeUndefined();
  });
  it("パレットはカタログ順のカテゴリごと。Octicons 全件は OCT_IDS に分ける", () => {
    expect(m.icons.OCT_IDS).toHaveLength(
      CATALOG.filter((ic) => ic.category === OCTICONS_ALL_CATEGORY).length,
    );
    const cats = m.icons.PAL_GROUPS.map(([c]) => c);
    expect(cats).not.toContain(OCTICONS_ALL_CATEGORY);
    expect(new Set(cats).size).toBe(cats.length);
    expect(
      m.icons.PAL_GROUPS.flatMap(([, items]) => items.map(([id]) => id)),
    ).toEqual(
      CATALOG.filter((ic) => ic.category !== OCTICONS_ALL_CATEGORY).map(
        (ic) => ic.id,
      ),
    );
  });
  it("iconUrl：無いアイコンは空、汎用は data: URI、それ以外は配信 URL", () => {
    expect(m.icons.iconUrl("nope")).toBe("");
    expect(m.icons.iconUrl("g-user")).toMatch(/^data:image\/svg\+xml;base64,/);
    expect(m.icons.iconUrl("workers")).toBe(m.icons.iconOf("workers")!.url);
  });
});

describe("icons: 書き出し用の読み込み", () => {
  it("取得した SVG を data: URI にして覚え、2回目は取得しない。汎用は取得しない", async () => {
    const fetch = vi.fn(svgResponse);
    vi.stubGlobal("fetch", fetch);
    await m.icons.loadAllIcons(["workers", "workers", "g-user"]);
    await m.icons.loadAllIcons(["workers"]);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(m.icons.dataOf("workers")).toBe(
      "data:image/svg+xml;base64,PHN2Zy8+",
    );
    expect(m.icons.dataOf("g-user")).toBe(m.icons.iconUrl("g-user"));
    expect(m.icons.dataOf("r2")).toBe("");
  });
  it("取得に失敗したら理由をつけて知らせる（HTTP の状態・不明なアイコン）", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(new Response("", { status: 404 })),
    );
    await expect(m.icons.loadAllIcons(["workers"])).rejects.toThrow(
      "アイコンの読み込みに失敗しました（HTTP 404）",
    );
    await expect(m.icons.loadAllIcons(["nope"])).rejects.toThrow(
      "（不明なアイコン: nope）",
    );
  });
  it("ファイルを直接開いているときは、Web サーバー経由で開くよう伝える", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("failed")));
    setURL("file:///x/index.html");
    await expect(m.icons.loadAllIcons(["workers"])).rejects.toThrow(
      "Web サーバー経由",
    );
  });
});

describe("icons: 画面の色", () => {
  it("GitHub のアイコン：auto はテーマの文字色、指定があればその色", () => {
    expect(m.icons.ghColorScreen()).toBe("var(--text)");
    m.S.settings.ghColor = "#333333";
    expect(m.icons.ghColorScreen()).toBe("#333333");
  });
  it("ロゴ：ほぼ黒はテーマの色、それ以外はブランド色、色が無ければ黒とみなす", () => {
    expect(m.icons.brandScreen(m.icons.iconOf("si-nextdotjs")!)).toBe(
      "var(--logo)",
    );
    expect(m.icons.brandScreen(m.icons.iconOf("si-react")!)).toBe("#61DAFB");
    expect(
      m.icons.brandScreen({ ...m.icons.iconOf("si-react")!, hex: undefined }),
    ).toBe("var(--logo)");
  });
  it("applyPaletteColors は CSS 変数に設定の色を入れる", () => {
    m.S.settings.iconColor = "#111111";
    m.S.settings.genericColor = "#222222";
    m.icons.applyPaletteColors();
    const st = document.documentElement.style;
    expect([
      st.getPropertyValue("--cf-color"),
      st.getPropertyValue("--gen-color"),
      st.getPropertyValue("--gh-color"),
    ]).toEqual(["#111111", "#222222", "var(--text)"]);
  });
});
