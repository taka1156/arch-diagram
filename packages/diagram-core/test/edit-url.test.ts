import { compressToEncodedURIComponent } from "lz-string";
import { describe, expect, it } from "vite-plus/test";
import {
  EXAMPLES,
  decodeDiagram,
  editHash,
  editPayloadFromHash,
  encodeDiagram,
} from "../src/index";

describe("edit-url", () => {
  const f = EXAMPLES[1]!.diagram;
  it("encode → decode で元に戻る（v と doc だけを入れる）", () => {
    const withExtra = { ...f, settings: { credit: false } };
    expect(decodeDiagram(encodeDiagram(withExtra))).toEqual({
      v: 1,
      doc: f.doc,
    });
  });
  it("URL にそのまま入る文字だけ", () => {
    expect(encodeDiagram(f)).toMatch(/^[A-Za-z0-9+\-$]+$/);
  });
  it("ハッシュから取り出す（#about などは対象外）", () => {
    const h = editHash(f);
    expect(h.startsWith("#d=")).toBe(true);
    expect(editPayloadFromHash(h)).toBe(encodeDiagram(f));
    expect(editPayloadFromHash("d=abc")).toBe("abc");
    expect(editPayloadFromHash("#about")).toBeNull();
    expect(editPayloadFromHash("")).toBeNull();
  });
  it("壊れた値は Error", () => {
    expect(() => decodeDiagram("")).toThrow("展開できませんでした");
    expect(() => decodeDiagram("%%%")).toThrow("展開できませんでした");
  });
});

describe("edit-url: 壊れた値", () => {
  it("展開できない値は「URL が途中で切れている」と伝える", () => {
    expect(() => decodeDiagram("")).toThrow("展開できませんでした");
  });
  it("展開できても JSON でなければ「JSON として読めない」と伝える", () => {
    expect(() => decodeDiagram(compressToEncodedURIComponent("{"))).toThrow(
      "JSON として読めませんでした",
    );
  });
  it("#d= の後ろが空なら空文字（編集URLのハッシュではある）", () => {
    expect(editPayloadFromHash("#d=")).toBe("");
  });
});
