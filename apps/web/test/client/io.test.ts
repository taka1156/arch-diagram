// @vitest-environment happy-dom
// 読み込み（JSON・編集URL）と書き出し。編集URLを開く主な流れ（開く・キャンセル・壊れた URL）は editor.test.ts で見る
import { editHash, encodeDiagram } from "@arch-diagram/diagram-core";
import type {
  DiagramDoc,
  DiagramFile,
  IconNode,
} from "@arch-diagram/diagram-core";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { FakeClipboard, FakeContext2D } from "./fixtures/fakes";
import { fresh } from "./fixtures/fresh";
import type { Mods } from "./fixtures/fresh";

let m: Mods;
const icon = (id: string, x: number, y: number): IconNode => ({
  id,
  type: "icon",
  icon: "workers",
  label: "W",
  x,
  y,
});
const pair = (): DiagramDoc => ({
  nodes: [icon("a", 0, 0), icon("b", 160, 0)],
  edges: [{ id: "e", from: "a", to: "b" }],
});
const jsonFile = (data: unknown, name = "a.json", type = "") =>
  new File([typeof data === "string" ? data : JSON.stringify(data)], name, {
    type,
  });
/** ダウンロードしたファイル名と中身 */
let saved: Array<{ name: string; blob: Blob }> = [];
/** 捨てた URL */
let revoked: Array<string> = [];

beforeEach(async () => {
  m = await fresh();
  saved = [];
  vi.stubGlobal("confirm", () => true);
  vi.spyOn(URL, "createObjectURL").mockImplementation((b) => {
    if (b instanceof Blob) {
      saved.push({ name: "", blob: b });
    }
    return "blob:x";
  });
  revoked = [];
  vi.spyOn(URL, "revokeObjectURL").mockImplementation((url) => {
    revoked.push(url);
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    saved.at(-1)!.name = this.download;
  });
  vi.stubGlobal("fetch", () => Promise.resolve(new Response("<svg/>")));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("io: 検査と問題の一覧", () => {
  it("checkInput：使える要素が無ければ doc: null と、全エラーの文言", () => {
    const r = m.io.checkInput({ v: 2 });
    expect(r.doc).toBeNull();
    expect(r).toMatchObject({
      error: expect.stringContaining("doc がありません"),
      issues: [{ code: "ROOT_INVALID" }],
    });
  });
  it("checkInput：旧形式を読み、グリッドに吸着させず、レイアウトの問題は出さない", () => {
    const r = m.io.checkInput({ nodes: [icon("a", 7, 9)], edges: [] });
    expect(r.doc?.nodes[0]).toMatchObject({ x: 7, y: 9 });
    expect(r.issues).toEqual([]);
  });
  it("checkInput：壊れた要素は除き、settings を引き継ぐ", () => {
    const r = m.io.checkInput({
      v: 1,
      doc: {
        nodes: [
          icon("a", 0, 0),
          { id: "x", type: "icon", icon: "nope", x: 0, y: 0 },
        ],
        edges: [],
      },
      settings: { iconColor: "#123456" },
    });
    expect(r.doc?.nodes.map((n) => n.id)).toEqual(["a"]);
    expect(r).toMatchObject({
      settings: { iconColor: "#123456" },
      issues: [{ code: "ICON_UNKNOWN" }],
    });
  });
  it("showIssues：0 件なら一覧を閉じ、あれば題と一覧を持つ。closeIssues で閉じる", () => {
    const issues = m.io.checkInput({ v: 2 }).issues;
    m.io.showIssues("t", issues);
    expect(m.S.issues).toEqual({ title: "t", list: issues });
    m.io.showIssues("t", []);
    expect(m.S.issues).toBeNull();
    m.io.showIssues("t", issues);
    m.io.closeIssues();
    expect(m.S.issues).toBeNull();
  });
  it("dropNote は件数を入れる", () => {
    expect(m.io.dropNote(m.io.checkInput({ v: 2 }).issues)).toContain("1 件");
  });
});

describe("io: JSON を開く", () => {
  it("JSON として読めなければ知らせて、図は変えない", async () => {
    m.S.doc = pair();
    await m.io.openJSON(jsonFile("{"));
    expect(m.S.toast.msg).toBe("読み込めませんでした：JSON として読めません");
    expect(m.S.doc.nodes).toHaveLength(2);
  });
  it("使える要素が無ければ理由を知らせる", async () => {
    await m.io.openJSON(jsonFile({ v: 2 }));
    expect(m.S.toast.msg).toContain("読み込めませんでした：doc がありません");
  });
  it("読めたら図を置き換えて元に戻せるようにし、色を取り込む（無い色は今のまま）", async () => {
    m.S.doc = pair();
    m.S.sel = { kind: "node", id: "a" };
    m.S.pending = "a";
    const generic = m.S.settings.genericColor;
    await m.io.openJSON(
      jsonFile({
        v: 1,
        doc: { nodes: [icon("x", 0, 0)], edges: [] },
        settings: { iconColor: "#123456" },
      }),
    );
    expect(m.S.doc.nodes.map((n) => n.id)).toEqual(["x"]);
    expect(m.S.undoStack).toHaveLength(1);
    expect(m.S).toMatchObject({ sel: null, pending: null, issues: null });
    expect(m.S.settings).toMatchObject({
      iconColor: "#123456",
      genericColor: generic,
    });
    expect(m.S.toast.msg).toBe("読み込みました");
  });
  it("色に HTML を入れた JSON は、色を取り込まずに知らせる", async () => {
    const before = { ...m.S.settings };
    const iconColor = 'var(--x)"/><image href="x" onerror="alert(1)"/>';
    await m.io.openJSON(
      jsonFile({
        v: 1,
        doc: { nodes: [icon("x", 0, 0)], edges: [] },
        settings: { iconColor },
      }),
    );
    expect(m.S.doc.nodes.map((n) => n.id)).toEqual(["x"]);
    expect(m.S.settings).toEqual(before);
    expect(m.S.issues?.list).toMatchObject([{ path: "$.settings.iconColor" }]);
  });
  it("settings に無い色は今のまま（genericColor だけ取り込む）", async () => {
    const icon0 = m.S.settings.iconColor;
    await m.io.openJSON(
      jsonFile({
        v: 1,
        doc: { nodes: [icon("x", 0, 0)], edges: [] },
        settings: { genericColor: "#654321" },
      }),
    );
    expect(m.S.settings).toMatchObject({
      iconColor: icon0,
      genericColor: "#654321",
    });
  });
  it("settings が無ければ色は変えない。除いた要素は一覧に出す", async () => {
    const before = { ...m.S.settings };
    await m.io.openJSON(
      jsonFile({
        v: 1,
        doc: {
          nodes: [icon("x", 0, 0), { id: "y", type: "box", x: 0, y: 0 }],
          edges: [],
        },
      }),
    );
    expect(m.S.settings).toEqual(before);
    expect(m.S.issues?.list.map((i) => i.code)).toEqual(["NODE_TYPE_INVALID"]);
  });
  const dropped: Array<[string, File, string]> = [
    ["拡張子 .JSON（大文字）", jsonFile(pair(), "A.JSON"), "読み込みました"],
    [
      "種類が application/json",
      jsonFile(pair(), "a", "application/json"),
      "読み込みました",
    ],
    [
      "それ以外",
      jsonFile(pair(), "a.txt", "text/plain"),
      "JSON ファイルを落としてください",
    ],
  ];
  it.each(dropped)("落としたファイル：%s", async (_, f, msg) => {
    m.io.openDroppedFile(f);
    await vi.waitFor(() => expect(m.S.toast.msg).toBe(msg));
  });
});

describe("io: 編集URLを開く", () => {
  const open = (file: DiagramFile, ask: boolean) => {
    history.replaceState(null, "", "/" + editHash(file));
    return m.io.openFromHash({ ask });
  };
  it("編集URLのハッシュでなければ何もしない", () => {
    history.replaceState(null, "", "/#about");
    expect(m.io.openFromHash({ ask: true })).toBe(false);
    expect(location.hash).toBe("#about");
  });
  it("展開できても使える要素が無ければ、知らせて一覧に出す", () => {
    // 対応していない版の図（型に無い値なので後から入れる）
    const v2: DiagramFile = { v: 1, doc: { nodes: [], edges: [] } };
    Reflect.set(v2, "v", 2);
    history.replaceState(null, "", `/#d=${encodeDiagram(v2)}`);
    expect(m.io.openFromHash({ ask: true })).toBe(false);
    expect(location.hash).toBe("");
    expect(m.S.toast.msg).toContain("編集URLの図を開けませんでした：");
    expect(m.S.issues?.title).toBe("編集URLの図を開けませんでした");
  });
  it("ask: false なら、いまの図が違っても確認せずに開く", () => {
    const ask = vi.fn(() => false);
    vi.stubGlobal("confirm", ask);
    m.S.doc = { nodes: [icon("x", 0, 0)], edges: [] };
    expect(open({ v: 1, doc: pair() }, false)).toBe(true);
    expect(ask).not.toHaveBeenCalled();
    expect(m.S.undoStack).toHaveLength(1);
  });
  it("いまの図が空なら確認しない", () => {
    const ask = vi.fn(() => false);
    vi.stubGlobal("confirm", ask);
    expect(open({ v: 1, doc: pair() }, true)).toBe(true);
    expect(ask).not.toHaveBeenCalled();
  });
  it("いまの図と同じなら確認せず、元に戻す履歴も積まない", () => {
    const ask = vi.fn(() => false);
    vi.stubGlobal("confirm", ask);
    m.S.doc = m.io.checkInput({ v: 1, doc: pair() }).doc!;
    expect(open({ v: 1, doc: pair() }, true)).toBe(true);
    expect(ask).not.toHaveBeenCalled();
    expect(m.S.undoStack).toEqual([]);
    expect(m.S.toast.msg).toBe("編集URLの図を開きました");
  });
});

describe("io: 書き出しメニュー", () => {
  const run = (
    act: Parameters<Mods["io"]["runExportAction"]>[0],
    openFile = () => {},
  ) => m.io.runExportAction(act, openFile);

  it("開いているメニューを閉じてから実行する", async () => {
    const d = document.createElement("details");
    d.open = true;
    m.actions.setExportMenu(d);
    const openFile = vi.fn();
    await run("open", openFile);
    expect(d.open).toBe(false);
    expect(openFile).toHaveBeenCalledOnce();
  });
  it.each(["svg", "png", "drawio", "mermaid"] as const)(
    "%s：空の図は書き出さずに知らせる",
    async (act) => {
      await run(act);
      expect(m.S.toast.msg).toBe("図が空です");
      expect(saved).toEqual([]);
    },
  );
  it("svg：使っているアイコンを読み込んで SVG を保存する", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 17, 12));
    m.S.doc = pair();
    await run("svg");
    vi.useRealTimers();
    expect(saved.map((s) => s.name)).toEqual(["cf-diagram-2026-12-17.svg"]);
    expect(await saved[0].blob.text()).toContain(
      'href="data:image/svg+xml;base64,PHN2Zy8+"',
    );
    expect(m.S.toast.msg).toBe("SVG を保存しました");
  });
  it("アイコンを読み込めなければ理由を知らせる", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(new Response("", { status: 500 })),
    );
    m.S.doc = pair();
    await run("svg");
    expect(m.S.toast.msg).toBe("アイコンの読み込みに失敗しました（HTTP 500）");
  });
  it("drawio：draw.io ファイルを保存する", async () => {
    m.S.doc = pair();
    await run("drawio");
    expect(saved[0].name).toMatch(/^cf-diagram-\d{4}-\d{2}-\d{2}\.drawio$/);
    expect(await saved[0].blob.text()).toMatch(/^<mxfile /);
    expect(m.S.toast.msg).toBe("draw.io ファイルを保存しました");
  });
  it("library：全アイコンのライブラリを保存する", async () => {
    await run("library");
    expect(saved[0].name).toBe("cloudflare-icons.drawio-library.xml");
    expect(await saved[0].blob.text()).toMatch(/^<mxlibrary>/);
  });
  it("mermaid / iconlist：文字列をコピーして知らせる", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>(() =>
      Promise.resolve(),
    );
    vi.spyOn(navigator, "clipboard", "get").mockReturnValue(
      new FakeClipboard(writeText),
    );
    m.S.doc = pair();
    await run("mermaid");
    expect(writeText.mock.calls[0][0]).toMatch(/^flowchart LR\n/);
    expect(m.S.toast.msg).toBe(
      "Mermaid をコピーしました（アイコンは含まれません）",
    );
    await run("iconlist");
    const md = writeText.mock.calls[1][0];
    // 汎用と Octicons 全件は表に入れない
    expect(md).toContain("| Workers | ");
    expect(md).not.toContain("| ユーザー | ");
    expect(md).toContain(`ほかの Octicons（${m.icons.OCT_IDS.length} 個）`);
    expect(m.S.toast.msg).toBe("アイコンの URL 一覧をコピーしました");
  });
  it("clear：確認して図を消す", async () => {
    m.S.doc = pair();
    await run("clear");
    expect(m.S.doc.nodes).toEqual([]);
  });

  describe("png", () => {
    const ctx2d = new FakeContext2D(document.createElement("canvas"));
    beforeEach(() => {
      m.S.doc = pair();
      vi.stubGlobal(
        "Image",
        class {
          src = "";
          decode = () => Promise.resolve();
        },
      );
      vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
        ctx2d,
      );
      vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((cb) =>
        cb(new Blob(["png"])),
      );
    });
    it("2倍の大きさの白背景に描いて PNG を保存し、SVG の URL を捨てる", async () => {
      await run("png");
      expect(saved.map((s) => s.name)).toEqual([
        "",
        expect.stringMatching(/\.png$/),
      ]);
      expect(await saved[1].blob.text()).toBe("png");
      expect(ctx2d.fillStyle).toBe("#fff");
      expect(ctx2d.drawImage).toHaveBeenCalledTimes(2);
      expect(revoked).toContain("blob:x");
      expect(m.S.toast.msg).toBe("PNG を保存しました");
    });
    it("canvas が使えない・PNG にできないときは知らせる（URL は捨てる）", async () => {
      vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
      await run("png");
      expect(m.S.toast.msg).toBe("PNG を作れませんでした");
      vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
        ctx2d,
      );
      vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((cb) =>
        cb(null),
      );
      m.S.toast.msg = "";
      await run("png");
      expect(m.S.toast.msg).toBe("PNG を作れませんでした");
      expect(revoked).toHaveLength(2);
    });
  });
});
