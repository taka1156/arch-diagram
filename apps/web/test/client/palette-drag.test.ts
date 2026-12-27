// @vitest-environment happy-dom
// パレットからのドラッグ・フリック・タップ
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { canvasEls } from "./fixtures/canvas";
import { fresh } from "./fixtures/fresh";
import type { Mods } from "./fixtures/fresh";

let m: Mods;
let ac: AbortController;
let item: HTMLElement;
let now = 0;
/** target を ev.target にして押す */
function press(target: Element, o: PointerEventInit = {}) {
  const ev = new PointerEvent("pointerdown", {
    pointerId: 1,
    pointerType: "touch",
    clientX: 0,
    clientY: 0,
    ...o,
  });
  Object.defineProperty(ev, "target", { value: target });
  m.paletteDrag.onPalettePointerDown(ev);
}
const send = (
  type: string,
  x: number,
  y: number,
  t: number,
  o: PointerEventInit = {},
) => {
  now = t;
  window.dispatchEvent(
    new PointerEvent(type, { pointerId: 1, clientX: x, clientY: y, ...o }),
  );
};
const over = (el: Element | null) =>
  vi.spyOn(document, "elementFromPoint").mockReturnValue(el);
const ghost = () => document.getElementById("ghost");

beforeEach(async () => {
  m = await fresh();
  m.canvas.attachCanvas(canvasEls());
  item = document.createElement("button");
  item.className = "pal-item";
  item.dataset.icon = "workers";
  item.innerHTML = '<span class="pi">W</span>';
  document.body.append(item);
  now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  ac = new AbortController();
  m.paletteDrag.installPaletteDrag(ac.signal);
});
afterEach(() => {
  ac.abort();
  vi.restoreAllMocks();
});

describe("palette-drag: 始まり", () => {
  const ignored: Array<[string, () => Element, PointerEventInit]> = [
    ["パレットの項目の外", () => document.body, {}],
    ["アイコンIDの無い項目", () => (delete item.dataset.icon, item), {}],
    ["マウスの右ボタン", () => item, { pointerType: "mouse", button: 2 }],
  ];
  it.each(ignored)("%s を押しても始めない", (_, target, o) => {
    press(target(), o);
    send("pointerup", 0, 0, 10);
    expect(m.S.doc.nodes).toEqual([]);
  });
  it("マウスの左ボタンで項目の中を押したら始める", () => {
    press(item.querySelector(".pi")!, { pointerType: "mouse", button: 0 });
    send("pointerup", 0, 0, 10);
    expect(m.S.doc.nodes).toHaveLength(1);
  });
});

describe("palette-drag: 離したとき", () => {
  it("8px までの動きはタップとみなし、中央に追加して知らせる（境界値）", () => {
    press(item);
    send("pointermove", 8, 0, 5);
    expect(ghost()).toBeNull();
    send("pointerup", 8, 0, 10);
    expect(m.S.doc.nodes[0]).toMatchObject({ icon: "workers", x: 400, y: 304 });
    expect(m.S.toast.msg).toBe("Workers を追加しました");
  });
  it("8px を超えたら影を出して指に付いていき、キャンバスで離したらその位置に置く", () => {
    press(item);
    send("pointermove", 9, 0, 5);
    expect(ghost()?.innerHTML).toBe('<span class="pi">W</span>');
    send("pointermove", 100, 120, 10);
    expect([ghost()!.style.left, ghost()!.style.top]).toEqual([
      "100px",
      "120px",
    ]);
    over(document.getElementById("canvas"));
    send("pointerup", 100, 120, 20);
    expect(ghost()).toBeNull();
    expect(m.S.doc.nodes[0]).toMatchObject({ x: 96, y: 128 });
    expect(m.S.toast.show).toBe(false);
  });
  it("アイコンの見た目（.pi）が無い項目は空の影。影が消されていても動きは続ける", () => {
    item.innerHTML = "W";
    press(item);
    send("pointermove", 50, 0, 5);
    expect(ghost()?.innerHTML).toBe("");
    ghost()!.remove();
    send("pointermove", 60, 0, 6);
    over(document.getElementById("canvas"));
    send("pointerup", 60, 0, 7);
    expect(m.S.doc.nodes).toHaveLength(1);
  });
  it("影を出すときにポインターを捕まえられなくても続ける", () => {
    vi.spyOn(item, "setPointerCapture").mockImplementation(() => {
      throw new Error("no");
    });
    press(item);
    send("pointermove", 50, 0, 5);
    expect(ghost()).not.toBeNull();
  });

  const outside: Array<[string, () => Element | null]> = [
    ["キャンバスの外", () => null],
    [
      "拡大縮小ボタンの上",
      () =>
        Object.assign(document.createElement("div"), { className: "zoomBox" }),
    ],
    [
      "プロパティ欄の上",
      () => Object.assign(document.createElement("div"), { id: "inspector" }),
    ],
  ];
  it.each(outside)(
    "%s で離したら、素早く払ったときだけ中央に追加する",
    (_, el) => {
      const target = el();
      if (target) {
        document.getElementById("canvasWrap")!.append(target);
      }
      over(target);
      // 速さは押した位置から最後の動きまで（離した位置は含めない）。0.5px/ms を超えたら速い
      now = 0;
      press(item);
      send("pointermove", 100, 0, 200); // 0.5px/ms：遅い（境界値）
      send("pointerup", 100, 0, 210);
      expect(m.S.doc.nodes).toEqual([]);
      now = 1000;
      press(item);
      send("pointermove", 100, 0, 1100); // 1px/ms：速い
      send("pointerup", 100, 0, 1110);
      expect(m.S.doc.nodes).toHaveLength(1);
    },
  );
  it("速さは直近 8 回の動きで測る（前半がゆっくりでも最後が速ければフリック）", () => {
    over(null);
    press(item);
    for (let i = 1; i <= 12; i++) {
      send("pointermove", i * 10, 0, i * 1000);
    }
    for (let i = 1; i <= 8; i++) {
      send("pointermove", 120 + i * 40, 0, 12_000 + i * 10);
    }
    send("pointerup", 480, 0, 12_090);
    expect(m.S.doc.nodes).toHaveLength(1);
  });
  it("ブラウザに取られた（pointercancel）ら何もせず影を消す", () => {
    press(item);
    send("pointermove", 50, 0, 5);
    send("pointercancel", 50, 0, 6);
    expect(ghost()).toBeNull();
    send("pointerup", 50, 0, 7);
    expect(m.S.doc.nodes).toEqual([]);
  });
  it("別の指の動き・離しは無視する", () => {
    press(item);
    send("pointermove", 50, 0, 5, { pointerId: 2 });
    send("pointerup", 50, 0, 6, { pointerId: 2 });
    expect(ghost()).toBeNull();
    expect(m.S.doc.nodes).toEqual([]);
    send("pointerup", 0, 0, 7);
    expect(m.S.doc.nodes).toHaveLength(1);
  });
  it("止めたら（signal）window のリスナーを外す", () => {
    ac.abort();
    press(item);
    send("pointerup", 0, 0, 10);
    expect(m.S.doc.nodes).toEqual([]);
  });
});
