import { describe, expect, it } from "vite-plus/test";
import { base64Utf8, svgDataUri } from "../src/index";

describe("base64", () => {
  // 期待値は Node の Buffer.from(s).toString('base64') と同じ
  const table: Array<[string, string, string]> = [
    ["空文字", "", ""],
    ["1バイト・詰め物 ==", "a", "YQ=="],
    ["1バイト・詰め物 =", "ab", "YWI="],
    ["1バイト・詰め物なし", "abc", "YWJj"],
    ["2バイト文字（é）", "é", "w6k="],
    ["3バイト文字（あ）", "あ", "44GC"],
    ["4バイト文字（絵文字）", "😀", "8J+YgA=="],
  ];
  it.each(table)("base64Utf8：%s", (_, s, expected) => {
    expect(base64Utf8(s)).toBe(expected);
  });
  it("svgDataUri は SVG の data: URI", () => {
    expect(svgDataUri("abc")).toBe("data:image/svg+xml;base64,YWJj");
  });
});
