import { memo } from "hono/jsx";
import { attachCanvas, fitView, zoomAt } from "../canvas";
import type { CanvasEls } from "../canvas";
import { closeIssues, openDroppedFile } from "../io";
import { S, useVersion } from "../state";

function ModeBanner() {
  useVersion("mode");
  return (
    <div id="modeBanner" hidden={!S.connectMode}>
      接続モード：繋ぎたい 2 つをタップ
    </div>
  );
}

function IssueBox() {
  useVersion("issues");
  const box = S.issues;
  const max = 30;
  return (
    <div id="issueBox" role="alert" hidden={!box}>
      <div class="ib-head">
        <strong id="issueTitle">{box?.title ?? ""}</strong>
        <button
          type="button"
          id="btnIssueClose"
          title="閉じる"
          onClick={closeIssues}
        >
          ✕
        </button>
      </div>
      <ul id="issueList">
        {(box?.list ?? []).slice(0, max).map((i, idx) => (
          <li key={idx}>
            {i.message} <code>{i.code}</code>
          </li>
        ))}
        {box && box.list.length > max ? (
          <li>ほか {box.list.length - max} 件</li>
        ) : null}
      </ul>
    </div>
  );
}

// レイヤーの中身は canvas.ts が core の SVG 文字列で書き換える。要素がそろったら渡す
const found: Partial<CanvasEls> = {};
let detach: (() => void) | null = null;
const refOf = (key: keyof CanvasEls) => (el: Element | null) => {
  (found as Record<string, Element | undefined>)[key] = el ?? undefined;
  if (!el) {
    detach?.();
    detach = null;
    return;
  }
  const { svg, defs, gridRect, viewport, frames, edges, nodes, overlay } =
    found;
  if (
    svg &&
    defs &&
    gridRect &&
    viewport &&
    frames &&
    edges &&
    nodes &&
    overlay
  ) {
    detach?.();
    detach = attachCanvas({
      svg,
      defs,
      gridRect,
      viewport,
      frames,
      edges,
      nodes,
      overlay,
    });
  }
};

const onDragOver = (ev: DragEvent) => {
  if ([...(ev.dataTransfer?.types ?? [])].includes("Files")) {
    ev.preventDefault();
  }
};
const onDrop = (ev: DragEvent) => {
  const f = ev.dataTransfer?.files?.[0];
  if (!f) {
    return;
  }
  ev.preventDefault();
  openDroppedFile(f);
};

/** キャンバス。親が描き直しても中身を作り直さないように memo にする */
export const CanvasView = memo(() => (
  <div id="canvasWrap" onDragOver={onDragOver} onDrop={onDrop}>
    <svg
      id="canvas"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="構成図のキャンバス"
      ref={refOf("svg")}
    >
      <defs id="defs" ref={refOf("defs")}></defs>
      <rect
        id="gridRect"
        x="0"
        y="0"
        width="100%"
        height="100%"
        fill="url(#gridPat)"
        ref={refOf("gridRect")}
      ></rect>
      <g id="viewport" ref={refOf("viewport")}>
        <g id="layerFrames" ref={refOf("frames")}></g>
        <g id="layerEdges" ref={refOf("edges")}></g>
        <g id="layerNodes" ref={refOf("nodes")}></g>
        <g id="layerOverlay" ref={refOf("overlay")}></g>
      </g>
    </svg>
    <ModeBanner />
    <IssueBox />
    <div class="zoomBox" id="zoomBox">
      <button
        id="btnZoomOut"
        type="button"
        title="縮小"
        onClick={() => zoomAt(0.8)}
      >
        −
      </button>
      <button id="btnFit" type="button" title="全体を表示" onClick={fitView}>
        全体
      </button>
      <button
        id="btnZoomIn"
        type="button"
        title="拡大"
        onClick={() => zoomAt(1.25)}
      >
        ＋
      </button>
    </div>
  </div>
));
