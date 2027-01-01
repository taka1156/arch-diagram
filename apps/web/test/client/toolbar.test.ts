// @vitest-environment happy-dom
// ツールバー：接続・追加・削除・設定の開閉・書き出しメニュー・ファイルを開く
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
const click = async (s: string) => {
  $(s).click();
  await flush();
};

beforeEach(async () => {
  m = await boot({
    v: 1,
    doc: {
      nodes: [
        { id: "a", type: "icon", icon: "workers", label: "", x: 0, y: 0 },
      ],
      edges: [],
    },
  });
});
afterEach(async () => {
  m.stop();
  await new Promise((r) => {
    setTimeout(r, 350);
  });
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Toolbar", () => {
  it("接続ボタンは押すたびに切り替え、オンのときだけ primary", async () => {
    expect($("#btnConnect").getAttribute("variant")).toBe("secondary");
    await click("#btnConnect");
    expect(m.S.connectMode).toBe(true);
    expect($("#btnConnect").getAttribute("variant")).toBe("primary");
    await click("#btnConnect");
    expect(m.S.connectMode).toBe(false);
    expect($("#btnConnect").getAttribute("variant")).toBe("secondary");
  });
  it("枠・テキストを追加する", async () => {
    await click("#btnFrame");
    await click("#btnText");
    expect(m.S.doc.nodes.map((n) => n.type)).toEqual(["icon", "frame", "text"]);
  });
  it("削除ボタン：選んでいれば消し、選んでいなければ選ぶように知らせる", async () => {
    await click("#btnDelete");
    expect(m.S.toast.msg).toBe("消したいものを選んでください");
    m.actions.select({ kind: "node", id: "a" });
    await click("#btnDelete");
    expect(m.S.doc.nodes).toEqual([]);
  });
  it("設定ボタンでプロパティ欄を開け閉めする", async () => {
    expect(m.S.inspectorClosed).toBe(true);
    await click("#btnSettings");
    expect(m.S.inspectorClosed).toBe(false);
    await click("#btnSettings");
    expect(m.S.inspectorClosed).toBe(true);
  });
  it("書き出しメニューは区切り線をはさんで項目を並べる", () => {
    const menu = $("#exportMenu");
    expect(menu.querySelectorAll(":scope > hr")).toHaveLength(3);
    expect(
      [...menu.querySelectorAll<HTMLElement>(":scope > mk-menu-item")].map(
        (b) => b.dataset.act,
      ),
    ).toEqual([
      "svg",
      "png",
      "drawio",
      "mermaid",
      "json",
      "open",
      "library",
      "iconlist",
      "clear",
    ]);
  });
  // hono/jsx/dom は onChange を input イベントで受ける（ブラウザはファイルを選ぶと input と change の両方を出す）
  it("「JSON を開く…」はファイル選択を開き、選んだファイルを読み込んで入力を空にする", async () => {
    const input = $<HTMLInputElement>("#fileOpen");
    const pick = vi.spyOn(input, "click").mockImplementation(() => {});
    await click('#exportMenu mk-menu-item[data-act="open"]');
    expect(pick).toHaveBeenCalledOnce();

    const file = new File(
      [JSON.stringify({ v: 1, doc: { nodes: [], edges: [] } })],
      "a.json",
    );
    Object.defineProperty(input, "files", {
      value: [file],
      configurable: true,
    });
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await vi.waitFor(() => expect(m.S.toast.msg).toBe("読み込みました"));
    expect(m.S.doc.nodes).toEqual([]);
    expect(input.value).toBe("");
  });
  it("ファイルを選ばずに閉じたら何もしない", async () => {
    const input = $<HTMLInputElement>("#fileOpen");
    Object.defineProperty(input, "files", { value: [], configurable: true });
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
    expect(m.S.doc.nodes).toHaveLength(1);
  });
});
