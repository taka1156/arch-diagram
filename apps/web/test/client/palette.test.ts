// @vitest-environment happy-dom
// ① アイコン：項目の見た目・絞り込み・Octicons 全件の開閉・キーボードでの追加。ドラッグは palette-drag.test.ts で見る
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { $, boot, flush } from "./fixtures/boot";
import type { Booted } from "./fixtures/boot";

let m: Booted;
const search = async (q: string) => {
  const input = $<HTMLInputElement>("#palSearch");
  input.value = q;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  await flush();
};
const item = (id: string) => $(`.pal-item[data-icon="${id}"]`);
const visibleCats = () =>
  [
    ...document.querySelectorAll<HTMLElement>(
      "#palList > .pal-cat:not(.pal-more-toggle)",
    ),
  ].filter((c) => !c.hidden).length;

beforeEach(async () => {
  m = await boot({ v: 1, doc: { nodes: [], edges: [] } });
});
afterEach(async () => {
  m.stop();
  await new Promise((r) => {
    setTimeout(r, 350);
  });
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Palette: 項目の見た目", () => {
  const cls: Array<[string, string, string]> = [
    ["Cloudflare は色付けの class なし", "workers", "pi"],
    ["ロゴ（Simple Icons）は brand", "si-react", "pi brand"],
    ["GitHub のロゴは logo", "gh-github", "pi logo"],
    ["GitHub のアイコンは gh", "gh-actions", "pi gh"],
    ["汎用は gen", "g-user", "pi gen"],
  ];
  it.each(cls)("%s", (_, id, expected) => {
    expect(item(id).querySelector(".pi")!.className).toBe(expected);
  });
  it("ロゴだけ背景にブランドの色を入れる", () => {
    expect(
      item("si-react").querySelector<HTMLElement>(".pi")!.style.backgroundColor,
    ).toBe("#61DAFB");
    expect(
      item("workers").querySelector<HTMLElement>(".pi")!.style.backgroundColor,
    ).toBe("");
  });
});

describe("Palette: 絞り込みと Octicons 全件", () => {
  it("初めは Octicons 全件を閉じ、押すと開く・もう一度で閉じる", async () => {
    expect($("#palMore").getAttribute("aria-expanded")).toBe("false");
    expect($("#palMore").textContent).toMatch(/ ▸$/);
    expect($(".pal-more").hidden).toBe(true);
    await search("");
    $("#palMore").click();
    await flush();
    expect($("#palMore").textContent).toMatch(/ ▾$/);
    expect($(".pal-more").hidden).toBe(false);
    $("#palMore").click();
    await flush();
    expect($(".pal-more").hidden).toBe(true);
  });
  it("検索が Octicons に当たれば全件の欄を開き、当たらないカテゴリは隠す（大文字小文字・前後の空白は無視）", async () => {
    await search("  DATABASE ");
    expect($(".pal-more").hidden).toBe(false);
    expect(item("oct-database").hidden).toBe(false);
    expect(item("workers").hidden).toBe(true);
    expect(visibleCats()).toBeLessThan(m.icons.PAL_GROUPS.length);
  });
  it("Octicons に当たらなければ全件の欄とボタンを隠す", async () => {
    await search("hyperdrive");
    expect($("#palMore").hidden).toBe(true);
    expect($(".pal-more").hidden).toBe(true);
    expect(visibleCats()).toBe(1);
  });
});

describe("Palette: 操作", () => {
  it("キーボードで押したら（detail 0）中央に追加し、マウスのクリックでは追加しない", async () => {
    item("workers").dispatchEvent(
      new MouseEvent("click", { bubbles: true, detail: 1 }),
    );
    expect(m.S.doc.nodes).toEqual([]);
    item("workers")
      .querySelector("span")!
      .dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
    expect(m.S.doc.nodes).toMatchObject([{ icon: "workers" }]);
  });
  it("項目の外をキーボードで押しても何もしない", () => {
    $("#palList .pal-cat").dispatchEvent(
      new MouseEvent("click", { bubbles: true, detail: 0 }),
    );
    expect(m.S.doc.nodes).toEqual([]);
  });
  it("項目の上では長押しのメニューを出さない", () => {
    const onItem = new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
    });
    item("workers").dispatchEvent(onItem);
    expect(onItem.defaultPrevented).toBe(true);
    const outside = new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
    });
    $("#palList .pal-cat").dispatchEvent(outside);
    expect(outside.defaultPrevented).toBe(false);
  });
  it("ライセンスのリンクはライセンスのタブに切り替える", async () => {
    const ev = new MouseEvent("click", { bubbles: true, cancelable: true });
    $("#palette .credit a").dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(m.S.tab).toBe("about");
  });
});
