// @vitest-environment happy-dom
// 保存・トースト・コピー・ダウンロードなどの小さな道具
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { FakeClipboard } from "./fixtures/fakes";
import { fresh } from "./fixtures/fresh";
import type { Mods } from "./fixtures/fresh";

let m: Mods;
beforeEach(async () => {
  m = await fresh();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("util: localStorage", () => {
  it("lsGet：無ければ既定値（省略時 null）、あれば値", () => {
    expect(m.util.lsGet("k")).toBeNull();
    expect(m.util.lsGet("k", "d")).toBe("d");
    m.util.lsSet("k", "v");
    expect(m.util.lsGet("k", "d")).toBe("v");
  });
  it("読み書きで例外が出ても止まらない（読みは既定値、書きは何もしない）", () => {
    m.util.lsSet("k", "v");
    vi.spyOn(localStorage, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(localStorage, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    expect(m.util.lsGet("k", "d")).toBe("d");
    expect(() => m.util.lsSet("k", "v")).not.toThrow();
  });
});

describe("util: 時間", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  it("debounce：最後の呼び出しの引数で、既定 150ms 後に1回だけ呼ぶ（境界値）", () => {
    const fn = vi.fn();
    const d = m.util.debounce(fn);
    d(1);
    d(2);
    vi.advanceTimersByTime(149);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledExactlyOnceWith(2);
  });
  it("toast：表示して 2400ms 後に消す。続けて出したら時間を延ばす", () => {
    m.util.toast("a");
    expect(m.S.toast).toEqual({ msg: "a", show: true });
    vi.advanceTimersByTime(2000);
    m.util.toast("b");
    vi.advanceTimersByTime(2399);
    expect(m.S.toast).toEqual({ msg: "b", show: true });
    vi.advanceTimersByTime(1);
    expect(m.S.toast).toEqual({ msg: "b", show: false });
  });
  it("stamp：今日の日付を YYYY-MM-DD（月日はゼロ埋め）", () => {
    vi.setSystemTime(new Date(2026, 0, 5, 12));
    expect(m.util.stamp()).toBe("2026-01-05");
    vi.setSystemTime(new Date(2026, 11, 17, 12));
    expect(m.util.stamp()).toBe("2026-12-17");
  });
});

describe("util: ブラウザ", () => {
  it("isNarrow は幅 860px 以下のメディアクエリ", () => {
    const mm = vi.fn((q: string) => ({ matches: q === "(max-width: 860px)" }));
    vi.stubGlobal("matchMedia", mm);
    expect(m.util.isNarrow()).toBe(true);
  });
  it("copyText：クリップボードに書けたら知らせる（文言は省略時「コピーしました」）", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.spyOn(navigator, "clipboard", "get").mockReturnValue(
      new FakeClipboard(writeText),
    );
    await m.util.copyText("x");
    expect(writeText).toHaveBeenCalledWith("x");
    expect(m.S.toast.msg).toBe("コピーしました");
  });
  it("copyText：クリップボードが使えなければ textarea と execCommand で写し、textarea は消す", async () => {
    vi.spyOn(navigator, "clipboard", "get").mockReturnValue(
      new FakeClipboard(() => Promise.reject(new Error("denied"))),
    );
    const exec = vi.fn(() => {
      expect(document.querySelector("textarea")?.value).toBe("x");
      return true;
    });
    Object.assign(document, { execCommand: exec });
    await m.util.copyText("x", "写しました");
    expect(exec).toHaveBeenCalledWith("copy");
    expect(document.querySelector("textarea")).toBeNull();
    expect(m.S.toast.msg).toBe("写しました");
  });
  it("copyText：execCommand も失敗したら写さずに知らせる", async () => {
    vi.spyOn(navigator, "clipboard", "get").mockReturnValue(
      new FakeClipboard(() => Promise.reject(new Error("denied"))),
    );
    Object.assign(document, {
      execCommand: () => {
        throw new Error("nope");
      },
    });
    await m.util.copyText("x");
    expect(document.querySelector("textarea")).toBeNull();
    expect(m.S.toast.msg).toBe("コピーしました");
  });
  it("download：Blob の URL を名前つきのリンクで開き、リンクを消して 4000ms 後に URL を捨てる", () => {
    vi.useFakeTimers();
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:x");
    const revoke = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => {});
    const clicked: Array<{ href: string; download: string }> = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push({ href: this.href, download: this.download });
    });
    m.util.download(new Blob(["a"]), "a.txt");
    expect(clicked).toEqual([{ href: "blob:x", download: "a.txt" }]);
    expect(document.querySelector("a")).toBeNull();
    vi.advanceTimersByTime(3999);
    expect(revoke).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(revoke).toHaveBeenCalledWith("blob:x");
  });
  it("replaceUrl：URL を書き換える。書き換えられなくても止まらない", () => {
    m.util.replaceUrl("/x?y=1");
    expect(location.pathname + location.search).toBe("/x?y=1");
    vi.spyOn(history, "replaceState").mockImplementation(() => {
      throw new Error("file:");
    });
    expect(() => m.util.replaceUrl("/z")).not.toThrow();
    expect(location.pathname).toBe("/x");
  });
});
