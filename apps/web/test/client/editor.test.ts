// @vitest-environment happy-dom
// エディター（hono/jsx/dom）を DOM 上で起動して、主な操作が通るかを見る。見た目（CSS・配置）は見ない
import { editHash, getExample } from "@arch-diagram/diagram-core";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vite-plus/test";

const STORAGE_KEY = "webtools:cf_diagram";
const $ = <T extends Element = HTMLElement>(s: string): T => {
  const el = document.querySelector<T>(s);
  if (!el) {
    throw new Error("見つからない: " + s);
  }
  return el;
};
const flush = () =>
  new Promise((r) => {
    setTimeout(r, 30);
  });
const ids = (sel: string) =>
  [...document.querySelectorAll<HTMLElement>(sel)].map((g) => g.dataset.id);
const nodeIds = () => ids("#layerNodes .node");
const frameIds = () => ids("#layerFrames .frame");
const toastText = () => document.querySelector("#toast")?.textContent ?? "";

let stop: (() => void) | null = null;
/** 毎回モジュールを読み直して、まっさらな状態で起動する（#app が無いので main は自動では描かない） */
async function boot(
  opts: { hash?: string; saved?: unknown } = {},
): Promise<void> {
  vi.resetModules();
  document.body.innerHTML = "";
  const { mount } = await import("../../src/client/main");
  localStorage.clear();
  if (opts.saved) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(opts.saved));
  }
  history.replaceState(null, "", "/" + (opts.hash ?? ""));
  const root = document.createElement("div");
  root.id = "app";
  document.body.append(root);
  stop = mount(root);
  await flush();
}

function pointer(el: Element, type: string, id = 1): void {
  el.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      pointerId: id,
      pointerType: "mouse",
      button: 0,
      clientX: 10,
      clientY: 10,
    }),
  );
}
/** キャンバスのノードを押して離す（選択する） */
async function tapNode(id: string): Promise<void> {
  const g = $(
    `#layerNodes .node[data-id="${id}"] .n-card, #layerNodes .node[data-id="${id}"] text`,
  );
  pointer(g, "pointerdown");
  pointer(g, "pointerup");
  await flush();
}
const keyboardClick = (el: Element) =>
  el.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));

beforeEach(() => {
  vi.stubGlobal("confirm", () => true);
});
afterEach(async () => {
  stop?.();
  stop = null;
  // 前の回の保存（300ms 遅らせて書く）が次の回の localStorage に混ざらないように待つ
  await new Promise((r) => {
    setTimeout(r, 350);
  });
  vi.unstubAllGlobals();
});

describe("起動", () => {
  test("初期図と全体設定を表示する", async () => {
    await boot();
    expect(frameIds()).toEqual(["f1"]);
    expect(nodeIds()).toEqual(["u", "a", "w", "r", "d"]);
    expect($("#inspTitle").textContent).toBe("② 設定");
    expect($<HTMLButtonElement>("#btnUndo").disabled).toBe(true);
    expect(document.querySelectorAll(".pal-item").length).toBeGreaterThan(500);
    expect($("#issueBox").hidden).toBe(true);
  });

  test("保存されていた図の壊れた要素は除いて読み込み、一覧に出す", async () => {
    await boot({
      saved: {
        v: 1,
        doc: {
          nodes: [
            { id: "x", type: "icon", icon: "r2", label: "R2", x: 0, y: 0 },
            { id: "bad", type: "icon", icon: "nope", x: 0, y: 0 },
          ],
          edges: [{ id: "e", from: "x", to: "gone" }],
        },
      },
    });
    expect(nodeIds()).toEqual(["x"]);
    expect($("#issueBox").hidden).toBe(false);
    expect($("#issueTitle").textContent).toContain("2 件");
    expect(document.querySelectorAll("#issueList li").length).toBe(2);
    $("#btnIssueClose").click();
    await flush();
    expect($("#issueBox").hidden).toBe(true);
  });
});

describe("編集URL", () => {
  const ex = getExample("ci-deploy-workers");
  if (!ex) {
    throw new Error("作例がない");
  }
  const hash = editHash(ex.diagram);

  test("URL の図を開き、ハッシュを消す", async () => {
    await boot({ hash });
    expect(frameIds().length + nodeIds().length).toBe(
      ex.diagram.doc.nodes.length,
    );
    expect(location.hash).toBe("");
    expect(toastText()).toBe("編集URLの図を開きました");
  });

  test("保存済みの図があって確認でキャンセルしたら、いまの図のまま", async () => {
    vi.stubGlobal("confirm", () => false);
    await boot({
      hash,
      saved: {
        v: 1,
        doc: {
          nodes: [{ id: "x", type: "text", label: "メモ", x: 0, y: 0 }],
          edges: [],
        },
      },
    });
    expect(nodeIds()).toEqual(["x"]);
    expect(location.hash).toBe("");
    expect(toastText()).toBe("いまの図のままにしました");
  });

  test("壊れた URL は知らせて、初期図のまま", async () => {
    await boot({ hash: "#d=broken!!" });
    expect(nodeIds()).toEqual(["u", "a", "w", "r", "d"]);
    expect(toastText()).toContain("編集URLの図を開けませんでした");
  });
});

describe("編集", () => {
  test("パレットから追加し、元に戻す・やり直す", async () => {
    await boot();
    keyboardClick($('.pal-item[data-icon="hyperdrive"]'));
    await flush();
    expect(nodeIds()).toHaveLength(6);
    expect($("#inspTitle").textContent).toBe("② Hyperdrive");
    expect($<HTMLButtonElement>("#btnUndo").disabled).toBe(false);

    $("#btnUndo").click();
    await flush();
    expect(nodeIds()).toHaveLength(5);
    expect($<HTMLButtonElement>("#btnRedo").disabled).toBe(false);

    $("#btnRedo").click();
    await flush();
    expect(nodeIds()).toHaveLength(6);
  });

  test("キャンバスで選んでラベルを変える", async () => {
    await boot();
    await tapNode("w");
    expect($("#inspTitle").textContent).toBe("② Workers");
    const label = $<HTMLTextAreaElement>("#fLabel");
    label.value = "API";
    label.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
    expect($('#layerNodes .node[data-id="w"]').textContent).toBe("API");
  });

  test("線を選んで矢印を変える", async () => {
    await boot();
    const edge = $("#layerEdges .edge");
    pointer(edge, "pointerdown");
    pointer(edge, "pointerup");
    await flush();
    expect($("#inspTitle").textContent).toBe("② 線");
    $('[data-seg="arrow"] input[data-v="both"]').click();
    await flush();
    expect($('[data-seg="arrow"] input:checked').dataset.v).toBe("both");
  });

  test("Delete キーで選んだノードを消す", async () => {
    await boot();
    await tapNode("r");
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Delete", bubbles: true }),
    );
    await flush();
    expect(nodeIds()).toEqual(["u", "a", "w", "d"]);
  });

  test("接続モードを切り替える", async () => {
    await boot();
    $("#btnConnect").click();
    await flush();
    expect($("#btnConnect").getAttribute("variant")).toBe("primary");
    expect($("#modeBanner").hidden).toBe(false);
  });
});

describe("画面", () => {
  test("パレットを絞り込む", async () => {
    await boot();
    const search = $<HTMLInputElement>("#palSearch");
    search.value = "hyperdrive";
    search.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
    const visible = [
      ...document.querySelectorAll<HTMLElement>(".pal-item"),
    ].filter((b) => !b.hidden);
    expect(visible.map((b) => b.dataset.icon)).toEqual(["hyperdrive"]);
  });

  test("ライセンスのタブに切り替える", async () => {
    await boot();
    $("mk-tabs").dispatchEvent(
      new CustomEvent("mk-change", {
        detail: { index: 1, tab: $("#tabAbout") },
        bubbles: true,
        composed: true,
      }),
    );
    await flush();
    expect($("#about").hidden).toBe(false);
    expect($("#editorPanel").hidden).toBe(true);
    expect(location.hash).toBe("#about");
    // npm のライセンス文は virtual:icon-assets の URL を指す
    const octLicense = [
      ...document.querySelectorAll<HTMLAnchorElement>("#about a"),
    ].find((a) => a.textContent === "Octicons: MIT License");
    expect(octLicense?.getAttribute("href")).toMatch(/LICENSE/);
    $("#btnBackEditor").click();
    await flush();
    expect($("#editorPanel").hidden).toBe(false);
  });

  test("テーマを切り替える", async () => {
    await boot();
    expect($("#btnTheme").textContent).toBe("🌓 自動");
    $("#btnTheme").click();
    await flush();
    expect($("#btnTheme").textContent).toBe("☀️ ライト");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  });

  test("JSON で保存する", async () => {
    const blobs: Array<Blob> = [];
    vi.stubGlobal(
      "URL",
      Object.assign(URL, {
        createObjectURL: (b: Blob) => (blobs.push(b), "blob:x"),
        revokeObjectURL: () => {},
      }),
    );
    await boot();
    $('#exportMenu mk-menu-item[data-act="json"]').click();
    await flush();
    expect(toastText()).toBe("JSON を保存しました");
    const saved = JSON.parse(await blobs[0].text());
    expect(saved.doc.nodes).toHaveLength(6);
  });
});
