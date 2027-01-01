// @vitest-environment happy-dom
// 画面の外枠（ヘッダー・タブ・トースト）とキャンバスの部品（接続モードの帯・問題の一覧・ファイルのドロップ・拡大縮小ボタン）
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
const icon = (id: string, x: number) => ({
  id,
  type: "icon",
  icon: "workers",
  label: "",
  x,
  y: 0,
});

beforeEach(async () => {
  m = await boot({ v: 1, doc: { nodes: [icon("a", 0)], edges: [] } });
});
afterEach(async () => {
  m.stop();
  await new Promise((r) => {
    setTimeout(r, 350);
  });
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.doUnmock("driver.js");
  vi.doUnmock("driver.js/dist/driver.css");
});

const pickTab = (index: number) =>
  $("mk-tabs").dispatchEvent(
    new CustomEvent("mk-change", {
      detail: { index, tab: $(index === 1 ? "#tabAbout" : "#tabEditor") },
      bubbles: true,
      composed: true,
    }),
  );
describe("App: ヘッダーとタブ", () => {
  it("？ボタンでツアーを始める", async () => {
    const drive = vi.fn();
    vi.doMock("driver.js", () => ({ driver: () => ({ drive }) }));
    vi.doMock("driver.js/dist/driver.css", () => ({}));
    $("#btnHelp").click();
    await vi.waitFor(() => expect(drive).toHaveBeenCalledOnce());
  });
  it("ツアーはライセンスのタブ・書き出しメニュー（mono-kit の部品）の中の要素を指す", async () => {
    type Step = { element?: unknown; popover: { title: string } };
    const driver = vi.fn<(o: { steps: Array<Step> }) => { drive: () => void }>(
      () => ({
        drive: () => {},
      }),
    );
    vi.doMock("driver.js", () => ({ driver }));
    vi.doMock("driver.js/dist/driver.css", () => ({}));
    await m.shell.runTour();
    const step = driver.mock.calls[0][0].steps.find(
      (s) => s.popover.title === "ℹ️ アイコンのライセンス",
    );
    const button = $("#tabAbout").shadowRoot?.querySelector("button");
    expect(button).toBeTruthy();
    expect(step?.element).toBe(button);
    const menu = driver.mock.calls[0][0].steps.find(
      (s) => s.popover.title === "書き出し",
    );
    const anchor = $("#exportMenu").shadowRoot?.querySelector(".anchor");
    expect(anchor).toBeTruthy();
    expect(menu?.element).toBe(anchor);
  });
  it("タブの切り替え（mk-change）で表示と選択中のタブを変える", async () => {
    pickTab(1);
    await flush();
    expect(m.S.tab).toBe("about");
    expect($("#tabAbout").hasAttribute("selected")).toBe(true);
    expect($("#tabEditor").hasAttribute("selected")).toBe(false);
    expect($("#editorPanel").hidden).toBe(true);
    expect($("#about").hidden).toBe(false);
  });
  it("エディターのタブを選ぶと戻る", async () => {
    m.shell.showTab("about");
    await flush();
    pickTab(0);
    await flush();
    expect(m.S.tab).toBe("editor");
    expect($("#tabEditor").hasAttribute("selected")).toBe(true);
    expect($("#editorPanel").hidden).toBe(false);
  });
  it("トースト：文言が無ければ出さず、出ている間だけ置く", async () => {
    expect(document.querySelector("#toast")).toBeNull();
    m.util.toast("こんにちは");
    await flush();
    expect($("#toast").textContent).toBe("こんにちは");
    m.S.toast = { msg: "こんにちは", show: false };
    m.state.notify("toast");
    await flush();
    expect(document.querySelector("#toast")).toBeNull();
  });
  it("トーストの閉じるボタン（mk-close）で消す", async () => {
    m.util.toast("こんにちは");
    await flush();
    $("#toast").dispatchEvent(
      new CustomEvent("mk-close", {
        detail: {},
        bubbles: true,
        composed: true,
      }),
    );
    await flush();
    expect(m.S.toast.show).toBe(false);
    expect(document.querySelector("#toast")).toBeNull();
  });
});

/** dataTransfer を持つドラッグのイベント（happy-dom の DragEvent は dataTransfer を初期値から受け取らないので、あとから入れる） */
const drag = (type: string, dataTransfer: unknown) => {
  const ev = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(ev, "dataTransfer", { value: dataTransfer });
  $("#canvasWrap").dispatchEvent(ev);
  return ev;
};
describe("CanvasView", () => {
  it("問題の一覧は 30 件まで。それより多ければ残りの件数を出す（境界値）", async () => {
    const issues = (n: number) =>
      m.io.checkInput({
        v: 1,
        doc: { nodes: Array.from({ length: n }, () => 1), edges: [] },
      }).issues;
    m.io.showIssues("t", issues(30));
    await flush();
    expect(document.querySelectorAll("#issueList li")).toHaveLength(30);
    m.io.showIssues("t", issues(31));
    await flush();
    const li = document.querySelectorAll("#issueList li");
    expect(li).toHaveLength(31);
    expect(li[30].textContent).toBe("ほか 1 件");
  });
  it("接続モードの帯は接続モードのときだけ出す", async () => {
    expect($("#modeBanner").hidden).toBe(true);
    m.actions.setConnectMode(true);
    await flush();
    expect($("#modeBanner").hidden).toBe(false);
  });
  it("拡大・縮小・全体のボタン", async () => {
    const k0 = m.S.view.k;
    $("#btnZoomIn").click();
    expect(m.S.view.k).toBeCloseTo(m.canvas.clampK(k0 * 1.25));
    $("#btnZoomOut").click();
    $("#btnZoomOut").click();
    expect(m.S.view.k).toBeCloseTo(m.canvas.clampK(k0 * 1.25 * 0.8 * 0.8));
    $("#btnFit").click();
    expect(m.S.view.k).toBeCloseTo(k0);
  });

  it("ファイルを持ったドラッグのときだけドロップを受け付ける", () => {
    expect(drag("dragover", { types: ["Files"] }).defaultPrevented).toBe(true);
    expect(drag("dragover", { types: ["text/plain"] }).defaultPrevented).toBe(
      false,
    );
    expect(drag("dragover", null).defaultPrevented).toBe(false);
  });
  it("落としたファイルを開く。ファイルが無ければ何もしない", async () => {
    expect(drag("drop", { files: [] }).defaultPrevented).toBe(false);
    expect(drag("drop", null).defaultPrevented).toBe(false);
    const f = new File(
      [
        JSON.stringify({
          v: 1,
          doc: { nodes: [icon("x", 0), icon("y", 160)], edges: [] },
        }),
      ],
      "d.json",
    );
    expect(drag("drop", { files: [f] }).defaultPrevented).toBe(true);
    await vi.waitFor(() =>
      expect(m.S.doc.nodes.map((n) => n.id)).toEqual(["x", "y"]),
    );
  });
  it("問題の一覧の ✕ で閉じる", async () => {
    m.io.showIssues("t", m.io.checkInput({ v: 2 }).issues);
    await flush();
    $("#btnIssueClose").click();
    await flush();
    expect($("#issueBox").hidden).toBe(true);
  });
});

describe("main", () => {
  it("読み込んだときに #app があれば、そこに描いて起動する", async () => {
    m.stop();
    vi.resetModules();
    document.body.innerHTML = '<div id="app"></div>';
    await import("../../src/client/main");
    await flush();
    expect(document.querySelector("#app #inspector")).not.toBeNull();
    const shell = await import("../../src/client/shell");
    // 起動していれば、テーマの切り替えが #app の中のボタンに出る
    shell.cycleTheme();
    await flush();
    expect(document.querySelector("#btnTheme")!.textContent).toBe("☀️ ライト");
  });
});
