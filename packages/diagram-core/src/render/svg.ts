// SVG 文字列の組み立て（DOM に依存しない）。画面表示と書き出しで共通
// 既存エディターの drawFrame / drawNode / drawEdge / markerDefs / tintFilter / buildSVG を移植
import { FALLBACK_ICON, ICONS, getIcon, tintGroup } from "../catalog/catalog";
import type { BrandIconEntry, IconEntry } from "../catalog/catalog";
import { creditsFor } from "../catalog/credits";
import type { Credit } from "../catalog/credits";
import { DEFAULT_SETTINGS, FRAME_COLORS } from "../diagram/schema";
import type {
  DiagramDoc,
  DiagramEdge,
  DiagramSettings,
  FrameNode,
  IconNode,
  TextNode,
} from "../diagram/schema";
import {
  EDGE_LABEL_LH,
  ICON_LABEL_LH,
  bounds,
  edgeGeom,
  edgeLabelSize,
  iconScale,
  lines,
  nodeBox,
  nodeLookup,
  sortedFrames,
  textFontSize,
  textWidth,
} from "./geometry";
import type { NodeLookup } from "./geometry";

export const SVGNS = "http://www.w3.org/2000/svg";
export const FONT =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Sans", "Noto Sans JP", Meiryo, sans-serif';
/** 書き出し（白背景）での固定色 */
export const EXPORT_COLORS = {
  card: "#ffffff",
  cardStroke: "#d0d7de",
  text: "#1f2328",
  edge: "#57606a",
  halo: "#ffffff",
} as const;
/** 書き出しでの GitHub ロゴの色 */
export const LOGO_EXPORT = "#000000";
/** 書き出しでの GitHub アイコン（ghColor: auto）の色 */
export const GH_AUTO_EXPORT = "#1f2328";

export const esc = (s: unknown): string =>
  String(s).replaceAll(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ] ?? c,
  );

/** アイコンID → 描画に使うアイコン（無ければ代わりのアイコン） */
const fallbackIcon = getIcon(FALLBACK_ICON);
if (!fallbackIcon) {
  throw new Error(`代わりのアイコン ${FALLBACK_ICON} がカタログに無い`);
}
export const iconOrFallback = (id: string | undefined): IconEntry =>
  (id && getIcon(id)) || fallbackIcon;

/** 色付け：黒い部分を指定色に、白い部分は透明にする（元の SVG は書き換えない）
 *  color に 'var(--x)' を渡すと画面のテーマに合わせて色が変わる（画面表示用） */
export function tintFilter(id: string, color: string): string {
  // 後ろに HTML を続けた値を通さないよう、var(--名前) の形だけをそのまま入れる
  const flood = /^var\(--[\w-]+\)$/.test(color)
    ? `flood-color="currentColor" style="color:${color}"`
    : `flood-color="${esc(color)}"`;
  return `<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -0.2126 -0.7152 -0.0722 1 0" result="a"/><feFlood ${flood}/><feComposite in2="a" operator="in"/></filter>`;
}

export const filterIdOf = (ic: IconEntry): string => {
  const g = tintGroup(ic);
  return g === "gen"
    ? "tint-gen"
    : g === "brand"
      ? "tint-" + ic.id
      : g === "gh"
        ? ic.logo
          ? "tint-logo"
          : "tint-gh"
        : "tint-cf";
};

/** ほぼ黒のロゴ（ダーク表示で白にする） */
export const isDarkHex = (hex: string): boolean => {
  const n = Number.parseInt(hex.slice(1), 16);
  return (
    0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255) < 40
  );
};

export const brandIcons = (): Array<BrandIconEntry> =>
  ICONS.filter((ic): ic is BrandIconEntry => ic.family === "simple-icons");

type ColorSettings = Pick<
  DiagramSettings,
  "iconColor" | "genericColor" | "ghColor"
>;

export const ghColorExport = (s: ColorSettings): string =>
  s.ghColor === "auto" ? GH_AUTO_EXPORT : s.ghColor;

/** 色付けフィルターの定義一式。mode: 'screen' は CSS 変数（--text / --logo）で色を付ける */
export function tintDefs(s: ColorSettings, mode: "screen" | "export"): string {
  const screen = mode === "screen";
  const gh =
    s.ghColor === "auto"
      ? screen
        ? "var(--text)"
        : GH_AUTO_EXPORT
      : s.ghColor;
  return (
    tintFilter("tint-cf", s.iconColor) +
    tintFilter("tint-gen", s.genericColor) +
    tintFilter("tint-gh", gh) +
    tintFilter("tint-logo", screen ? "var(--logo)" : LOGO_EXPORT) +
    brandIcons()
      .map((ic) =>
        tintFilter(
          "tint-" + ic.id,
          screen && isDarkHex(ic.hex) ? "var(--logo)" : ic.hex,
        ),
      )
      .join("")
  );
}

/** 1アイコン分の書き出し色 */
export function exportColorOf(ic: IconEntry, s: ColorSettings): string {
  if (ic.family === "simple-icons") {
    return ic.hex;
  }
  const g = tintGroup(ic);
  return g === "gen"
    ? s.genericColor
    : g === "gh"
      ? ic.logo
        ? LOGO_EXPORT
        : ghColorExport(s)
      : s.iconColor;
}

/** 描画の状態。export: true なら書き出し用（固定色・操作用の要素なし） */
export interface DrawContext {
  export: boolean;
  /** アイコンID → 画像の href */
  hrefOf: (iconId: string) => string;
  selectedId?: string | null;
  pendingId?: string | null;
  hoverId?: string | null;
}

function labelTspans(text: string | undefined, lh: number): string {
  return lines(text)
    .map((l, i) => `<tspan x="0" dy="${i ? lh : 0}">${esc(l)}</tspan>`)
    .join("");
}

export function drawFrame(n: FrameNode, ctx: DrawContext): string {
  const ex = ctx.export;
  const c = n.color || FRAME_COLORS[0],
    isSel = !ex && ctx.selectedId === n.id;
  const fill = n.fill ? c : "none";
  let s = `<g class="frame${isSel ? " sel" : ""}" data-id="${esc(n.id)}" transform="translate(${n.x} ${n.y})">`;
  s += `<rect class="f-rect" width="${n.w}" height="${n.h}" rx="10" fill="${esc(fill)}" fill-opacity="0.07" stroke="${esc(c)}" stroke-width="1.5" stroke-dasharray="7 5"/>`;
  if (!ex) {
    s += `<rect class="f-hit" width="${n.w}" height="${n.h}" rx="10"/>`;
  }
  if (n.label) {
    s += `<text class="f-label" x="12" y="22" fill="${esc(c)}"${ex ? ' font-size="13" font-weight="700"' : ""}>${esc(n.label)}</text>`;
  }
  if (isSel) {
    s += `<rect class="f-resize" data-resize="1" x="${n.w - 9}" y="${n.h - 9}" width="18" height="18" rx="4"/>`;
  }
  return s + "</g>";
}

export function drawNode(n: IconNode | TextNode, ctx: DrawContext): string {
  const ex = ctx.export;
  const cls = ["node", n.type === "text" ? "text" : "icon"];
  if (!ex && ctx.selectedId === n.id) {
    cls.push("sel");
  }
  if (!ex && ctx.pendingId === n.id) {
    cls.push("pending");
  }
  if (!ex && ctx.hoverId === n.id) {
    cls.push("hover");
  }
  let s = `<g class="${cls.join(" ")}" data-id="${esc(n.id)}" transform="translate(${n.x} ${n.y})">`;
  if (n.type === "text") {
    const b = nodeBox(n),
      fs = textFontSize(n),
      ls = lines(n.label);
    if (!ex) {
      s += `<rect class="t-box" x="${b.l}" y="${b.t}" width="${b.r - b.l}" height="${b.b - b.t}" rx="4"/>`;
    }
    s += `<text class="t-text" text-anchor="middle" y="${-((ls.length - 1) * fs * 1.35) / 2 + fs * 0.35}" style="font-size:${fs}px"${ex ? ` fill="${EXPORT_COLORS.text}" font-size="${fs}"` : ""}>${labelTspans(n.label, fs * 1.35)}</text>`;
    return s + "</g>";
  }
  const ic = iconOrFallback(n.icon);
  const k = iconScale(n),
    c = 32 * k,
    im = 20 * k;
  s += `<rect class="n-card" x="${-c}" y="${-c}" width="${c * 2}" height="${c * 2}" rx="${12 * Math.min(k, 1.5)}"${ex ? ` fill="${EXPORT_COLORS.card}" stroke="${EXPORT_COLORS.cardStroke}"` : ""}/>`;
  s += `<image href="${esc(ctx.hrefOf(ic.id))}" x="${-im}" y="${-im}" width="${im * 2}" height="${im * 2}" filter="url(#${filterIdOf(ic)})" preserveAspectRatio="xMidYMid meet"/>`;
  if (n.label) {
    s += `<text class="n-label" text-anchor="middle" y="${c + 18}"${ex ? ` fill="${EXPORT_COLORS.text}" font-size="12"` : ""}>${labelTspans(n.label, ICON_LABEL_LH)}</text>`;
  }
  return s + "</g>";
}

/** part: 'line'（線）か 'label'（ラベル）。ラベルは全部の線の上に重ねる */
export function drawEdge(
  e: DiagramEdge,
  nodeOf: NodeLookup,
  ctx: DrawContext,
  part: "line" | "label" = "line",
): string {
  const ex = ctx.export;
  const g = edgeGeom(e, nodeOf);
  if (!g) {
    return "";
  }
  if (part === "label") {
    if (!e.label) {
      return "";
    }
    const ls = lines(e.label),
      { w: lw, h: lh } = edgeLabelSize(e.label);
    return (
      `<g transform="translate(${g.mx} ${g.my})"><rect class="e-plate" x="${-lw / 2}" y="${-lh / 2}" width="${lw}" height="${lh}" rx="4"${ex ? ` fill="${EXPORT_COLORS.halo}"` : ""}/>` +
      `<text class="e-label" text-anchor="middle" y="${-(ls.length - 1) * (EDGE_LABEL_LH / 2) + 4}"${ex ? ` fill="${EXPORT_COLORS.text}" font-size="11"` : ""}>${labelTspans(e.label, EDGE_LABEL_LH)}</text></g>`
    );
  }
  const isSel = !ex && ctx.selectedId === e.id;
  const m = isSel ? "arrowSel" : "arrow";
  const arrow = e.arrow || "end";
  const me = arrow !== "none" ? ` marker-end="url(#${m})"` : "";
  const ms = arrow === "both" ? ` marker-start="url(#${m})"` : "";
  const dash = e.style === "dashed" ? ' stroke-dasharray="7 5"' : "";
  let s = `<g class="edge${isSel ? " sel" : ""}" data-id="${esc(e.id)}">`;
  if (!ex) {
    s += `<path class="e-hit" d="${g.d}"/>`;
  }
  s += `<path class="e-line" d="${g.d}"${dash}${me}${ms}${ex ? ` fill="none" stroke="${EXPORT_COLORS.edge}" stroke-width="1.6"` : ""}/>`;
  return s + "</g>";
}

export function markerDefs(ex: boolean): string {
  const mk = (id: string, cls: string, color?: string) =>
    `<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" markerUnits="strokeWidth" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="${cls}"${color ? ` fill="${color}"` : ""}/></marker>`;
  return ex
    ? mk("arrow", "m-fill", EXPORT_COLORS.edge)
    : mk("arrow", "m-fill") + mk("arrowSel", "m-fill-sel");
}

/** 3つのレイヤー（枠・線・ノード）の中身 */
export function drawLayers(
  doc: DiagramDoc,
  ctx: DrawContext,
): { frames: string; edges: string; nodes: string } {
  const nodeOf = nodeLookup(doc);
  return {
    frames: sortedFrames(doc)
      .map((n) => drawFrame(n, ctx))
      .join(""),
    edges:
      doc.edges.map((e) => drawEdge(e, nodeOf, ctx)).join("") +
      doc.edges.map((e) => drawEdge(e, nodeOf, ctx, "label")).join(""),
    nodes: doc.nodes
      .filter((n): n is IconNode | TextNode => n.type !== "frame")
      .map((n) => drawNode(n, ctx))
      .join(""),
  };
}

/** 図で使っているアイコンID（見つからないものは代わりのアイコン） */
export const usedIconIds = (doc: DiagramDoc): Array<string> =>
  doc.nodes
    .filter((n): n is IconNode => n.type === "icon")
    .map((n) => iconOrFallback(n.icon).id);

export interface ExportSvgOptions {
  settings?: Partial<DiagramSettings>;
  /** アイコンID → data: URI（呼び出し側で取得しておく） */
  dataOf: (iconId: string) => string;
}

/** 書き出し用 SVG（白背景・固定色・出典つき） */
export function buildExportSvg(
  doc: DiagramDoc,
  opts: ExportSvgOptions,
): { svg: string; w: number; h: number } {
  const st = { ...DEFAULT_SETTINGS, ...opts.settings };
  const b = bounds(doc);
  if (!b) {
    throw new Error("図が空です");
  }
  const cs: Array<Credit> = st.credit ? creditsFor(usedIconIds(doc)) : [];
  const pad = 32,
    creditH = cs.length ? cs.length * 14 + 10 : 0;
  const x = Math.floor(b.x - pad),
    y = Math.floor(b.y - pad);
  const creditW =
    Math.max(0, ...cs.map((c) => textWidth("Icons: " + c.short, 10))) + 32;
  const w = Math.ceil(Math.max(b.w + pad * 2, creditW)),
    h = Math.ceil(b.h + pad * 2 + creditH);
  const ctx: DrawContext = { export: true, hrefOf: opts.dataOf };
  const layers = drawLayers(doc, ctx);
  let s = `<svg xmlns="${SVGNS}" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}" font-family="${esc(FONT)}">`;
  s += `<title>構成図</title>`;
  if (cs.length) {
    s += `<desc>${esc(cs.map((c) => c.long).join(" "))}</desc>`;
  }
  s += `<defs>${tintDefs(st, "export")}${markerDefs(true)}</defs>`;
  s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#ffffff"/>`;
  s += layers.frames + layers.edges + layers.nodes;
  // 出典は 1 素材 1 行で右下に
  cs.forEach((c, i) => {
    s += `<text x="${x + w - 16}" y="${y + h - 12 - (cs.length - 1 - i) * 14}" text-anchor="end" font-size="10" fill="#8c959f">${esc((i ? "" : "Icons: ") + c.short)}</text>`;
  });
  return { svg: s + "</svg>", w, h };
}

/** 1アイコンを書き出し色で塗った SVG（draw.io 用） */
export function coloredIconSvg(
  id: string,
  dataUri: string,
  s: ColorSettings,
  size = 48,
): string {
  const ic = iconOrFallback(id);
  return `<svg xmlns="${SVGNS}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><defs>${tintFilter("t", exportColorOf(ic, s))}</defs><image href="${dataUri}" width="${size}" height="${size}" filter="url(#t)"/></svg>`;
}
