// @vitest-environment happy-dom
// 画面全体：テーマ・タブ・ツアー・キーボード・起動。エディター全体を描いた主な操作は editor.test.ts で見る
import type { DiagramDoc } from "@arch-diagram/diagram-core";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { canvasEls } from "./fixtures/canvas";
import { fresh, type Mods } from "./fixtures/fresh";

let m: Mods;
let stop: (() => void) | null = null;
const icon = (id: string, x: number, y: number) => ({
  id,
  type: "icon" as const,
  icon: "workers",
  label: "W",
  x,
  y,
});
const frame = (id: string, x: number, y: number) => ({
  id,
  type: "frame" as const,
  label: "",
  x,
  y,
  w: 320,
  h: 192,
});
const STORAGE_KEY = "webtools:cf_diagram";
const flush = () => new Promise((r) => setTimeout(r, 0));
/** 保存してから読み直して起動する */
async function boot(saved?: unknown, theme?: string): Promise<void> {
  if (saved !== undefined)
    localStorage.setItem(
      STORAGE_KEY,
      typeof saved === "string" ? saved : JSON.stringify(saved),
    );
  if (theme !== undefined) localStorage.setItem("webtools:theme", theme);
  stop = m.shell.start();
  await flush();
}

beforeEach(async () => {
  m = await fresh();
  vi.stubGlobal("confirm", () => true);
});
afterEach(() => {
  stop?.();
  stop = null;
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.doUnmock("driver.js");
  vi.doUnmock("driver.js/dist/driver.css");
});

describe("shell: テーマとタブ", () => {
  it("applyTheme：auto は属性を外し、それ以外は data-theme に入れて保存し、themechange を出す", () => {
    const changed = vi.fn();
    document.addEventListener("themechange", changed);
    m.shell.applyTheme("dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(localStorage.getItem("webtools:theme")).toBe("dark");
    m.shell.applyTheme("auto");
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
    expect(changed).toHaveBeenCalledTimes(2);
    document.removeEventListener("themechange", changed);
  });
  it("cycleTheme：自動 → ライト → ダーク → 自動", () => {
    const seen = [1, 2, 3].map(() => (m.shell.cycleTheme(), m.S.theme));
    expect(seen).toEqual(["light", "dark", "auto"]);
  });
  it("showTab：about はハッシュ #about、editor はハッシュなし（クエリは保つ）", () => {
    history.replaceState(null, "", "/?q=1");
    m.shell.showTab("about");
    expect([m.S.tab, location.search, location.hash]).toEqual([
      "about",
      "?q=1",
      "#about",
    ]);
    m.shell.showTab("editor");
    expect([m.S.tab, location.search, location.hash]).toEqual([
      "editor",
      "?q=1",
      "",
    ]);
  });
});

describe("shell: ツアー", () => {
  it("driver.js を読み込んでツアーを始める", async () => {
    const drive = vi.fn();
    const driver = vi.fn<(o: { steps: unknown[] }) => { drive: () => void }>(
      () => ({ drive }),
    );
    vi.doMock("driver.js", () => ({ driver }));
    vi.doMock("driver.js/dist/driver.css", () => ({}));
    await m.shell.runTour();
    expect(drive).toHaveBeenCalledOnce();
    expect(driver.mock.calls[0]![0].steps.length).toBeGreaterThan(5);
  });
  it("狭い画面では吹き出しの向きと、② 設定の指す先（設定ボタン）を変える", async () => {
    type Step = { element?: string; popover: { title: string; side?: string } };
    const driver = vi.fn<(o: { steps: Step[] }) => { drive: () => void }>(
      () => ({
        drive: () => {},
      }),
    );
    vi.doMock("driver.js", () => ({ driver }));
    vi.doMock("driver.js/dist/driver.css", () => ({}));
    const sides = async (narrow: boolean) => {
      vi.stubGlobal("matchMedia", () => ({ matches: narrow }));
      await m.shell.runTour();
      const steps = driver.mock.calls.at(-1)![0].steps;
      const by = (t: string) => steps.find((s) => s.popover.title === t)!;
      return [
        by("① アイコン").popover.side,
        by("② 設定").element,
        by("② 設定").popover.side,
      ];
    };
    expect(await sides(false)).toEqual(["right", "#inspector", "left"]);
    expect(await sides(true)).toEqual(["top", "#btnSettings", "bottom"]);
  });
  it("読み込めなければ知らせる", async () => {
    vi.doMock("driver.js", () => {
      throw new Error("offline");
    });
    await m.shell.runTour();
    expect(m.S.toast.msg).toBe("ツアーの読み込みに失敗しました");
  });
});

describe("shell: 起動", () => {
  it("テーマは保存されていた値。不正な値なら自動", async () => {
    await boot(undefined, "dark");
    expect(m.S.theme).toBe("dark");
    stop!();
    m = await fresh();
    await boot(undefined, "neon");
    expect(m.S.theme).toBe("auto");
  });
  it("保存が JSON として読めなければ初期図", async () => {
    await boot("{");
    expect(m.S.doc.nodes.map((n) => n.id)).toEqual([
      "f1",
      "u",
      "a",
      "w",
      "r",
      "d",
    ]);
    expect(m.S.issues).toBeNull();
  });
  it("保存された図に使える要素が無ければ初期図にして、読めなかったと知らせる", async () => {
    await boot({ v: 2, doc: { nodes: [], edges: [] } });
    expect(m.S.doc.nodes).toHaveLength(6);
    expect(m.S.issues?.title).toBe(
      "保存されていた図を読み込めませんでした（初期図を表示しています）",
    );
  });
  it("保存された設定は既定値に重ね、表示位置は倍率を 0.2〜3 に収めて使う", async () => {
    await boot({
      v: 1,
      doc: { nodes: [icon("a", 0, 0)], edges: [] },
      settings: { iconColor: "#123456" },
      view: { x: 10, k: 5 },
    });
    expect(m.S.settings).toMatchObject({ iconColor: "#123456", snap: true });
    expect(m.S.view).toEqual({ x: 10, y: 0, k: 3 });
  });
  it("保存された設定の不正な色は使わず、図が壊れていてもほかの設定は引き継ぐ", async () => {
    const iconColor = 'var(--x)"/><image href="x" onerror="alert(1)"/>';
    await boot({
      v: 2,
      doc: { nodes: [], edges: [] },
      settings: { iconColor, genericColor: "#123456" },
    });
    expect(m.S.settings).toMatchObject({
      iconColor: "#F38020",
      genericColor: "#123456",
    });
  });
  it("表示位置の倍率が数でなければ、全体が収まるように表示する", async () => {
    m.canvas.attachCanvas(canvasEls());
    await boot({
      v: 1,
      doc: { nodes: [icon("a", 0, 0)], edges: [] },
      view: { x: 10, y: 20, k: "x" },
    });
    await new Promise((r) => requestAnimationFrame(r));
    expect(m.S.view.k).toBe(1.4);
  });
  it("#about で開いたらライセンスのタブ", async () => {
    history.replaceState(null, "", "/#about");
    await boot();
    expect(m.S.tab).toBe("about");
  });
  it("アイコンの読み込み確認に失敗したら知らせる", async () => {
    const probes: { onerror: (() => void) | null; src: string }[] = [];
    vi.stubGlobal(
      "Image",
      class {
        onerror: (() => void) | null = null;
        src = "";
        constructor() {
          probes.push(this);
        }
      },
    );
    await boot();
    expect(probes).toHaveLength(3);
    probes[1]!.onerror!();
    expect(m.S.toast.msg).toBe(
      `アイコンの読み込みに失敗しました（${probes[1]!.src}）`,
    );
  });
  it("?onBoarding=1 で開いたら、その引数だけ消してツアーを始める", async () => {
    const drive = vi.fn();
    vi.doMock("driver.js", () => ({ driver: () => ({ drive }) }));
    vi.doMock("driver.js/dist/driver.css", () => ({}));
    history.replaceState(null, "", "/?onBoarding=1&x=2#about");
    await boot();
    expect(location.search + location.hash).toBe("?x=2#about");
    await vi.waitFor(() => expect(drive).toHaveBeenCalledOnce());
  });
  it("ページの読み込みが終わっていなければ、load のあとにツアーを始める（ほかの引数が無ければ ? も消す）", async () => {
    const drive = vi.fn();
    vi.doMock("driver.js", () => ({ driver: () => ({ drive }) }));
    vi.doMock("driver.js/dist/driver.css", () => ({}));
    vi.spyOn(document, "readyState", "get").mockReturnValue("loading");
    history.replaceState(null, "", "/?onBoarding=1");
    await boot();
    expect(location.href).toBe(location.origin + "/");
    expect(drive).not.toHaveBeenCalled();
    window.dispatchEvent(new Event("load"));
    await vi.waitFor(() => expect(drive).toHaveBeenCalledOnce());
  });
});

describe("shell: 起動後のイベント", () => {
  beforeEach(async () => {
    await boot();
  });
  it("ハッシュが変わったら、#about はライセンス、それ以外は編集のタブ", () => {
    history.replaceState(null, "", "/#about");
    window.dispatchEvent(new Event("hashchange"));
    expect(m.S.tab).toBe("about");
    history.replaceState(null, "", "/#x");
    window.dispatchEvent(new Event("hashchange"));
    expect(m.S.tab).toBe("editor");
  });
  it("開いているページに編集URLを貼ったら、その図を開いて編集のタブにする", async () => {
    const { editHash } = await import("@arch-diagram/diagram-core");
    m.shell.showTab("about");
    history.replaceState(
      null,
      "",
      "/" +
        editHash({
          v: 1,
          doc: { nodes: [icon("z", 0, 0)], edges: [] } as DiagramDoc,
        }),
    );
    window.dispatchEvent(new Event("hashchange"));
    expect(m.S.doc.nodes.map((n) => n.id)).toEqual(["z"]);
    expect(m.S.tab).toBe("editor");
  });
  it("書き出しメニューの外を押したら閉じ、中を押したら閉じない", () => {
    const menu = document.createElement("details");
    menu.id = "exportMenu";
    menu.innerHTML = "<button>x</button>";
    menu.open = true;
    document.body.append(menu);
    m.actions.setExportMenu(menu);
    menu
      .querySelector("button")!
      .dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    expect(menu.open).toBe(true);
    document.body.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true }),
    );
    expect(menu.open).toBe(false);
  });
  it("画面の大きさが変わったら、100ms 後にキャンバスの格子を描き直す", () => {
    vi.useFakeTimers();
    const els = canvasEls();
    m.canvas.attachCanvas(els);
    els.defs.innerHTML = "";
    window.dispatchEvent(new Event("resize"));
    vi.advanceTimersByTime(99);
    expect(els.defs.innerHTML).toBe("");
    vi.advanceTimersByTime(1);
    expect(els.defs.innerHTML).toContain("gridPat");
  });
  it("止めたら（戻り値）キーボードのリスナーを外す", () => {
    stop!();
    stop = null;
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "c" }));
    expect(m.S.connectMode).toBe(false);
  });
});

describe("shell: キーボード", () => {
  const key = (
    k: string,
    o: KeyboardEventInit = {},
    target: EventTarget = document,
  ) => {
    const ev = new KeyboardEvent("keydown", {
      key: k,
      bubbles: true,
      cancelable: true,
      ...o,
    });
    target.dispatchEvent(ev);
    return ev;
  };
  beforeEach(async () => {
    await boot();
    m.S.doc = {
      nodes: [
        icon("a", 0, 0),
        icon("b", 160, 0),
        frame("f", -64, -64),
        icon("c", 400, 400),
      ],
      edges: [{ id: "e", from: "a", to: "b" }],
    } as DiagramDoc;
  });

  it("Escape：入力中なら入力欄から抜けるだけ", () => {
    const input = document.createElement("input");
    document.body.append(input);
    input.focus();
    m.S.sel = { kind: "node", id: "a" };
    key("Escape", {}, input);
    expect(document.activeElement).not.toBe(input);
    expect(m.S.sel).not.toBeNull();
  });
  it("Escape：接続モードなら止め、そうでなければ選択を外す", () => {
    m.S.sel = { kind: "node", id: "a" };
    m.actions.setConnectMode(true);
    key("Escape");
    expect(m.S.connectMode).toBe(false);
    expect(m.S.sel).not.toBeNull();
    key("Escape");
    expect(m.S.sel).toBeNull();
  });
  it("入力中はほかのキーで図を変えない", () => {
    const ta = document.createElement("textarea");
    document.body.append(ta);
    m.S.sel = { kind: "node", id: "a" };
    key("Backspace", {}, ta);
    expect(m.S.doc.nodes).toHaveLength(4);
  });
  it("Ctrl+Z / ⌘+Z で元に戻し、Shift 付きと Ctrl+Y でやり直す", () => {
    m.actions.snapshot();
    m.S.doc.nodes.pop();
    expect(key("z", { ctrlKey: true }).defaultPrevented).toBe(true);
    expect(m.S.doc.nodes).toHaveLength(4);
    key("Z", { ctrlKey: true, shiftKey: true });
    expect(m.S.doc.nodes).toHaveLength(3);
    key("z", { metaKey: true });
    expect(m.S.doc.nodes).toHaveLength(4);
    expect(key("y", { ctrlKey: true }).defaultPrevented).toBe(true);
    expect(m.S.doc.nodes).toHaveLength(3);
  });
  it("Ctrl+D で選んだノードを複製する", () => {
    m.S.sel = { kind: "node", id: "a" };
    expect(key("d", { ctrlKey: true }).defaultPrevented).toBe(true);
    expect(m.S.doc.nodes).toHaveLength(5);
  });
  it("Backspace は選んでいるときだけ消す", () => {
    expect(key("Backspace").defaultPrevented).toBe(false);
    expect(m.S.undoStack).toEqual([]);
    m.S.sel = { kind: "edge", id: "e" };
    expect(key("Backspace").defaultPrevented).toBe(true);
    expect(m.S.doc.edges).toEqual([]);
  });
  it("C で接続モードを切り替える（Ctrl+C では切り替えない）", () => {
    key("c", { ctrlKey: true });
    expect(m.S.connectMode).toBe(false);
    key("C");
    expect(m.S.connectMode).toBe(true);
    key("c");
    expect(m.S.connectMode).toBe(false);
  });
  const arrows: [string, KeyboardEventInit, string, [number, number]][] = [
    ["→ で 16px", {}, "ArrowRight", [16, 0]],
    ["← で 16px", {}, "ArrowLeft", [-16, 0]],
    ["↑ で 16px", {}, "ArrowUp", [0, -16]],
    ["Shift+↓ で 64px", { shiftKey: true }, "ArrowDown", [0, 64]],
  ];
  it.each(arrows)(
    "矢印キー：選んだノードを %s 動かし、元に戻せる",
    (_, o, k, [dx, dy]) => {
      m.S.sel = { kind: "node", id: "c" };
      expect(key(k, o).defaultPrevented).toBe(true);
      expect(m.S.doc.nodes[3]).toMatchObject({ x: 400 + dx, y: 400 + dy });
      expect(m.S.undoStack).toHaveLength(1);
    },
  );
  it("矢印キー：枠なら中のノードも一緒に動かす", () => {
    m.S.sel = { kind: "node", id: "f" };
    key("ArrowRight");
    expect(m.S.doc.nodes.map((n) => n.x)).toEqual([16, 176, -48, 400]);
  });
  it("矢印キー：ノードを選んでいなければ（線を選んでいても）何もしない", () => {
    expect(key("ArrowRight").defaultPrevented).toBe(false);
    m.S.sel = { kind: "edge", id: "e" };
    expect(key("ArrowRight").defaultPrevented).toBe(false);
    m.S.sel = { kind: "node", id: "gone" };
    expect(key("ArrowRight").defaultPrevented).toBe(false);
    expect(m.S.undoStack).toEqual([]);
  });
  it("割り当ての無いキーは何もしない", () => {
    m.S.sel = { kind: "node", id: "a" };
    expect(key("x").defaultPrevented).toBe(false);
    expect(m.S.undoStack).toEqual([]);
  });
});
