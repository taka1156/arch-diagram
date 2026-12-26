// CanvasView と同じ構成の SVG 要素。happy-dom は配置を計算しないので、キャンバスの位置と大きさは固定値にする
import { vi } from "vite-plus/test";
import type { CanvasEls } from "../../../src/client/canvas";

const NS = "http://www.w3.org/2000/svg";

export function canvasEls(
  rect = { left: 0, top: 0, width: 800, height: 600 },
): CanvasEls {
  const make = <T extends Element>(tag: string, id: string): T => {
    const el = document.createElementNS(NS, tag) as unknown as T;
    el.id = id;
    return el;
  };
  const wrap = document.createElement("div");
  wrap.id = "canvasWrap";
  const svg = make<SVGSVGElement>("svg", "canvas");
  const els: CanvasEls = {
    svg,
    defs: make("defs", "defs"),
    gridRect: make("rect", "gridRect"),
    viewport: make("g", "viewport"),
    frames: make("g", "layerFrames"),
    edges: make("g", "layerEdges"),
    nodes: make("g", "layerNodes"),
    overlay: make("g", "layerOverlay"),
  };
  els.viewport.append(els.frames, els.edges, els.nodes, els.overlay);
  svg.append(els.defs, els.gridRect, els.viewport);
  wrap.append(svg);
  document.body.append(wrap);
  vi.spyOn(svg, "getBoundingClientRect").mockReturnValue(
    new DOMRect(rect.left, rect.top, rect.width, rect.height),
  );
  return els;
}
