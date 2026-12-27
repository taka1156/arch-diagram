// パレットからのドラッグ・フリック・タップ。指を離す位置はパレットの外なので、window で受ける
import { addIconNode } from "./actions";
import { toWorld } from "./canvas";
import { isElement } from "./dom";

type Drag = {
  id: string;
  el: HTMLElement;
  pid: number;
  x0: number;
  y0: number;
  moved: boolean;
  trail: Array<{ x: number; y: number; t: number }>;
};
let palDrag: Drag | null = null;

const ghost = (): HTMLElement | null => document.getElementById("ghost");
function overCanvas(x: number, y: number): boolean {
  const el = document.elementFromPoint(x, y);
  return !!(
    el &&
    el.closest("#canvasWrap") &&
    !el.closest(".zoomBox") &&
    !el.closest("#inspector")
  );
}

export function onPalettePointerDown(ev: PointerEvent): void {
  const it = isElement(ev.target)
    ? ev.target.closest<HTMLElement>(".pal-item")
    : null;
  if (
    !it ||
    !it.dataset.icon ||
    (ev.pointerType === "mouse" && ev.button !== 0)
  ) {
    return;
  }
  palDrag = {
    id: it.dataset.icon,
    el: it,
    pid: ev.pointerId,
    x0: ev.clientX,
    y0: ev.clientY,
    moved: false,
    trail: [{ x: ev.clientX, y: ev.clientY, t: performance.now() }],
  };
}

function onMove(ev: PointerEvent): void {
  if (!palDrag || ev.pointerId !== palDrag.pid) {
    return;
  }
  const d = Math.hypot(ev.clientX - palDrag.x0, ev.clientY - palDrag.y0);
  palDrag.trail.push({ x: ev.clientX, y: ev.clientY, t: performance.now() });
  if (palDrag.trail.length > 8) {
    palDrag.trail.shift();
  }
  if (!palDrag.moved && d > 8) {
    palDrag.moved = true;
    try {
      palDrag.el.setPointerCapture(ev.pointerId);
    } catch {
      // 取れなくてもドラッグは続ける
    }
    // ドラッグ中だけの一時的な表示なので、部品にせず直接置く
    const g = document.createElement("div");
    g.id = "ghost";
    g.innerHTML = palDrag.el.querySelector(".pi")?.outerHTML ?? "";
    document.body.append(g);
  }
  if (palDrag.moved) {
    const g = ghost();
    if (g) {
      g.style.left = ev.clientX + "px";
      g.style.top = ev.clientY + "px";
    }
  }
}

function endDrag(ev: PointerEvent, cancelled: boolean): void {
  if (!palDrag || ev.pointerId !== palDrag.pid) {
    return;
  }
  const p = palDrag;
  palDrag = null;
  ghost()?.remove();
  if (cancelled) {
    return;
  } // 横スクロールなどでブラウザに取られた
  if (!p.moved) {
    addIconNode(p.id); // タップ → 中央に追加
    return;
  }
  if (overCanvas(ev.clientX, ev.clientY)) {
    addIconNode(p.id, toWorld(ev.clientX, ev.clientY));
    return;
  }
  // フリック：素早く払ったら中央に追加
  const a = p.trail[0],
    b = p.trail.at(-1);
  if (!a || !b) {
    return;
  }
  const v = Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1, b.t - a.t);
  if (v > 0.5) {
    addIconNode(p.id);
  }
}

export function installPaletteDrag(signal: AbortSignal): void {
  window.addEventListener("pointermove", onMove, { signal });
  window.addEventListener("pointerup", (ev) => endDrag(ev, false), { signal });
  window.addEventListener("pointercancel", (ev) => endDrag(ev, true), {
    signal,
  });
}
