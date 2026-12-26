// @vitest-environment happy-dom
// ② プロパティ：選んだもの（枠・アイコン・テキスト・線）ごとの入力欄と、何も選んでいないときの全体設定
import {
  afterEach,
  assert,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { $, boot, flush } from "./fixtures/boot";
import type { Booted } from "./fixtures/boot";

let m: Booted;
const doc = {
  v: 1,
  doc: {
    nodes: [
      {
        id: "f",
        type: "frame",
        label: "枠A",
        x: -64,
        y: -64,
        w: 320,
        h: 192,
        color: "#2563eb",
      },
      { id: "a", type: "icon", icon: "workers", label: "", x: 0, y: 0 },
      {
        id: "b",
        type: "icon",
        icon: "r2",
        label: "ストレージ\n2行目",
        x: 160,
        y: 0,
        size: "l",
      },
      { id: "t", type: "text", label: "", x: 0, y: 320 },
    ],
    edges: [
      { id: "ab", from: "a", to: "b" },
      {
        id: "bt",
        from: "b",
        to: "t",
        label: "L",
        style: "dashed",
        arrow: "both",
        route: "elbow",
      },
    ],
  },
};
const sel = async (kind: "node" | "edge", id: string) => {
  m.actions.select({ kind, id });
  await flush();
};
const click = async (s: string) => {
  $(s).click();
  await flush();
};
const on = (seg: string) =>
  $(`#inspBody [data-seg="${seg}"] button.on`).dataset.v;
const title = () => $("#inspTitle").textContent;

beforeEach(async () => {
  m = await boot(doc);
});
afterEach(async () => {
  m.stop();
  await new Promise((r) => setTimeout(r, 350));
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Inspector: 題と開閉", () => {
  it("選んだものの種類で題が変わる（アイコンはカタログの名前）", async () => {
    const seen: Array<string | null> = [];
    for (const [k, id] of [
      ["node", "f"],
      ["node", "a"],
      ["node", "t"],
      ["edge", "ab"],
    ] as const) {
      await sel(k, id);
      seen.push(title());
    }
    m.actions.select(null);
    await flush();
    seen.push(title());
    expect(seen).toEqual(["② 枠", "② Workers", "② テキスト", "② 線", "② 設定"]);
  });
  it("カタログに無いアイコンは「アイコン」", async () => {
    const n = m.S.doc.nodes[1];
    assert(n?.type === "icon");
    n.icon = "nope";
    await sel("node", "a");
    expect(title()).toBe("② アイコン");
  });
  it("閉じているときは closed。✕ で閉じる", async () => {
    m.actions.setInspectorClosed(false);
    await flush();
    expect($("#inspector").classList.contains("closed")).toBe(false);
    await click("#btnInspClose");
    expect($("#inspector").classList.contains("closed")).toBe(true);
  });
});

describe("Inspector: 枠", () => {
  beforeEach(() => sel("node", "f"));
  it("見出しと今の色を表示し、色を押すと変えて元に戻せる", async () => {
    expect($<HTMLInputElement>("#fLabel").value).toBe("枠A");
    expect($("#inspBody .swatch.on").dataset.color).toBe("#2563eb");
    await click('#inspBody .swatch[data-color="#d1242f"]');
    expect(m.S.doc.nodes[0]).toMatchObject({ color: "#d1242f" });
    expect($("#inspBody .swatch.on").dataset.color).toBe("#d1242f");
    expect(m.S.undoStack).toHaveLength(1);
  });
  it("見出しの無い枠は空欄", async () => {
    delete (m.S.doc.nodes[0] as { label?: string }).label;
    m.actions.renderInspector();
    await flush();
    expect($<HTMLInputElement>("#fLabel").value).toBe("");
  });
  it("「薄く塗る」で塗りを切り替える", async () => {
    const box = $<HTMLInputElement>("#fFill");
    expect(box.checked).toBe(false);
    box.checked = true;
    box.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
    expect(m.S.doc.nodes[0]).toMatchObject({ fill: true });
  });
  it("見出しを打つと図に反映する", async () => {
    const input = $<HTMLInputElement>("#fLabel");
    input.value = "B";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(m.S.doc.nodes[0].label).toBe("B");
  });
  it("削除ボタンで消す", async () => {
    await click("#bDel");
    expect(m.S.doc.nodes.map((n) => n.id)).toEqual(["a", "b", "t"]);
  });
});

describe("Inspector: アイコン・テキスト", () => {
  it("アイコン：「ラベル」と大きさ（省略は中）。大きさを押すと変える", async () => {
    await sel("node", "a");
    expect($('label[for="fLabel"]').textContent).toBe("ラベル（改行できます）");
    expect(on("size")).toBe("m");
    await click('#inspBody [data-seg="size"] button[data-v="xl"]');
    expect(m.S.doc.nodes[1]).toMatchObject({ size: "xl" });
    expect(on("size")).toBe("xl");
  });
  it("アイコン：今の大きさ（大）を表示する", async () => {
    await sel("node", "b");
    expect(on("size")).toBe("l");
    expect([
      ...document.querySelectorAll('#inspBody [data-seg="size"] button'),
    ]).toHaveLength(4);
  });
  it("テキスト：「テキスト」と文字の大きさ（小・中・大、省略は中）", async () => {
    await sel("node", "t");
    expect($('label[for="fLabel"]').textContent).toBe(
      "テキスト（改行できます）",
    );
    expect(
      [...document.querySelectorAll('#inspBody [data-seg="size"] button')].map(
        (b) => b.textContent,
      ),
    ).toEqual(["小", "中", "大"]);
    expect(on("size")).toBe("m");
    await click('#inspBody [data-seg="size"] button[data-v="l"]');
    expect(m.S.doc.nodes[3]).toMatchObject({ size: "l" });
  });
  it("「ここから繋ぐ」で接続モードの始点にし、「複製」で複製する", async () => {
    await sel("node", "a");
    await click("#bConnFrom");
    expect(m.S).toMatchObject({ connectMode: true, pending: "a" });
    await click("#bDup");
    expect(m.S.doc.nodes).toHaveLength(5);
  });
});

describe("Inspector: 線", () => {
  it("繋いだ2つの名前（ラベルの1行目、無ければカタログの名前）と、省略時の見た目", async () => {
    await sel("edge", "ab");
    expect($("#inspBody .hint").textContent).toBe("Workers → ストレージ");
    expect([on("style"), on("arrow"), on("route")]).toEqual([
      "solid",
      "end",
      "straight",
    ]);
  });
  it("ラベルの無いテキスト・消えたノードは「?」。指定した見た目を表示する", async () => {
    m.S.doc.edges.push({ id: "tx", from: "t", to: "gone" });
    await sel("edge", "tx");
    expect($("#inspBody .hint").textContent).toBe("? → ?");
    await sel("edge", "bt");
    expect([on("style"), on("arrow"), on("route")]).toEqual([
      "dashed",
      "both",
      "elbow",
    ]);
  });
  it("線の種類・経路を変え、向きを反転し、ラベルを打つ", async () => {
    await sel("edge", "ab");
    await click('#inspBody [data-seg="style"] button[data-v="dashed"]');
    await click('#inspBody [data-seg="route"] button[data-v="elbow"]');
    await click("#bFlip");
    const input = $<HTMLInputElement>("#fLabel");
    input.value = "HTTPS";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(m.S.doc.edges[0]).toMatchObject({
      from: "b",
      to: "a",
      style: "dashed",
      route: "elbow",
      label: "HTTPS",
    });
    expect(m.S.undoStack).toHaveLength(3);
  });
});

// 選択が変わってから欄が描き直されるまでの間に押された場合。押した時点の選択に対して変える
describe("Inspector: 描き直す前に選択が変わっていたとき", () => {
  /** kind/id の欄を出してから、描き直さずに選択だけ next に変える */
  const stale = async (
    kind: "node" | "edge",
    id: string,
    next: typeof m.S.sel,
  ) => {
    await sel(kind, id);
    m.S.sel = next;
  };
  const type = (s: string, v: string) => {
    const input = $<HTMLInputElement>(s);
    input.value = v;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };
  it("何も選んでいなければ、ラベル・枠の色・線の種類を押しても何も変えない", async () => {
    const before = structuredClone(m.S.doc);
    await stale("node", "f", null);
    type("#fLabel", "X");
    await click('#inspBody .swatch[data-color="#d1242f"]');
    await stale("edge", "ab", null);
    await click('#inspBody [data-seg="style"] button[data-v="dashed"]');
    expect(m.S.doc).toEqual(before);
    expect(m.S.undoStack).toEqual([]);
  });
  it("別の種類に変わっていたら、その種類に無い値は入れない", async () => {
    const icon = () => m.S.doc.nodes[1] as object;
    await stale("node", "f", { kind: "node", id: "a" });
    await click('#inspBody .swatch[data-color="#d1242f"]');
    await stale("node", "f", { kind: "node", id: "a" });
    const fill = $<HTMLInputElement>("#fFill");
    fill.checked = true;
    fill.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
    await stale("node", "t", { kind: "node", id: "a" });
    await click('#inspBody [data-seg="size"] button[data-v="l"]');
    expect(icon()).not.toHaveProperty("color");
    expect(icon()).not.toHaveProperty("fill");
    expect(icon()).not.toHaveProperty("size");
    await stale("node", "a", { kind: "node", id: "t" });
    await click('#inspBody [data-seg="size"] button[data-v="xl"]');
    expect(m.S.doc.nodes[3]).toMatchObject({ size: "m" });
  });
});

describe("Inspector: 全体設定", () => {
  beforeEach(() =>
    sel("edge", "ab").then(() => (m.actions.select(null), flush())),
  );
  const swatchOn = (id: string) =>
    [
      ...$(`#${id}`).parentElement!.querySelectorAll<HTMLElement>(".swatch.on"),
    ].map((b) => b.title);
  it("今の色の見本に印を付ける（大文字小文字は区別しない）", async () => {
    m.S.settings.iconColor = "#f38020";
    m.actions.renderInspector();
    await flush();
    expect(swatchOn("fIconColor")).toEqual(["#F38020"]);
    expect(swatchOn("fGhColor")).toEqual(["自動（文字色）"]);
    expect($<HTMLInputElement>("#fGhColor").value).toBe("#1f2328");
  });
  /** 色の入力欄（id）と同じ欄にある、title の見本を押す */
  const pick = async (id: string, title: string) => {
    [...$(`#${id}`).parentElement!.querySelectorAll<HTMLElement>(".swatch")]
      .find((b) => b.title === title)!
      .click();
    await flush();
  };
  it("見本・色の入力で色を変え、パレットの色にも反映する", async () => {
    await pick("fGenColor", "#2563eb");
    expect(m.S.settings.genericColor).toBe("#2563eb");
    expect(document.documentElement.style.getPropertyValue("--gen-color")).toBe(
      "#2563eb",
    );
    await pick("fGhColor", "#8250df");
    expect(m.S.settings.ghColor).toBe("#8250df");
    expect($<HTMLInputElement>("#fGhColor").value).toBe("#8250df");
    const input = $<HTMLInputElement>("#fIconColor");
    input.value = "#123456";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
    expect(m.S.settings.iconColor).toBe("#123456");
    expect(document.documentElement.style.getPropertyValue("--cf-color")).toBe(
      "#123456",
    );
    await pick("fGhColor", "自動（文字色）");
    expect(m.S.settings.ghColor).toBe("auto");
  });
  it("新しく置く大きさ（省略は中）を選び、「すべてに適用」で今あるアイコンにも当てる", async () => {
    delete (m.S.settings as { iconSize?: string }).iconSize;
    m.actions.renderInspector();
    await flush();
    expect(on("gsize")).toBe("m");
    await click('#inspBody [data-seg="gsize"] button[data-v="s"]');
    expect(m.S.settings.iconSize).toBe("s");
    expect(on("gsize")).toBe("s");
    await click("#bSizeAll");
    expect(
      m.S.doc.nodes
        .filter((n) => n.type === "icon")
        .map((n) => (n as { size?: string }).size),
    ).toEqual(["s", "s"]);
  });
  it("グリッドに吸着・出典のチェックで設定を変える", async () => {
    for (const [id, key] of [
      ["fSnap", "snap"],
      ["fCredit", "credit"],
    ] as const) {
      const box = $<HTMLInputElement>(`#${id}`);
      expect(box.checked).toBe(true);
      box.checked = false;
      box.dispatchEvent(new Event("input", { bubbles: true }));
      expect(m.S.settings[key]).toBe(false);
    }
  });
});
