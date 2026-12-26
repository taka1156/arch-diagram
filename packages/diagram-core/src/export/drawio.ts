// draw.io（.drawio）とアイコンライブラリ（.xml）の XML 組み立て（既存の exportDrawio / exportLibrary を移植）
import { ICONS, OCTICONS_ALL_CATEGORY } from "../catalog/catalog";
import type { IconEntry } from "../catalog/catalog";
import { creditLine, creditsFor } from "../catalog/credits";
import { DEFAULT_SETTINGS, FRAME_COLORS } from "../diagram/schema";
import type { DiagramDoc, DiagramSettings } from "../diagram/schema";
import { bounds, iconScale, nodeBox, sortedFrames } from "../render/geometry";
import {
  coloredIconSvg,
  esc,
  iconOrFallback,
  usedIconIds,
} from "../render/svg";
import { base64Utf8 } from "../util/base64";

const xmlAttr = (s: unknown): string =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\n", "&#10;");
const htmlLabel = (s: string | undefined): string =>
  esc(s || "").replaceAll("\n", "<br>");

export interface DrawioOptions {
  settings?: Partial<DiagramSettings>;
  /** アイコンID → 元の SVG の data: URI（呼び出し側で取得しておく） */
  dataOf: (iconId: string) => string;
}

export function buildDrawio(doc: DiagramDoc, opts: DrawioOptions): string {
  if (!doc.nodes.length) {
    throw new Error("図が空です");
  }
  const st = { ...DEFAULT_SETTINGS, ...opts.settings };
  const cells = ['<mxCell id="0"/>', '<mxCell id="1" parent="0"/>'];
  const cid = (id: string) => "c" + id;
  for (const n of sortedFrames(doc)) {
    const c = n.color || FRAME_COLORS[0];
    const style = `rounded=1;arcSize=4;dashed=1;dashPattern=7 5;strokeColor=${c};fillColor=${n.fill ? c : "none"};fillOpacity=7;fontColor=${c};fontStyle=1;fontSize=13;verticalAlign=top;align=left;spacingLeft=10;spacingTop=2;whiteSpace=wrap;html=1;container=0;`;
    cells.push(
      `<mxCell id="${xmlAttr(cid(n.id))}" value="${xmlAttr(htmlLabel(n.label))}" style="${xmlAttr(style)}" vertex="1" parent="1"><mxGeometry x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" as="geometry"/></mxCell>`,
    );
  }
  for (const n of doc.nodes) {
    if (n.type === "frame") {
      continue;
    }
    if (n.type === "text") {
      const b = nodeBox(n);
      const style = `text;html=1;align=center;verticalAlign=middle;whiteSpace=wrap;fontSize=${b.fs};fontColor=#1f2328;`;
      cells.push(
        `<mxCell id="${xmlAttr(cid(n.id))}" value="${xmlAttr(htmlLabel(n.label))}" style="${xmlAttr(style)}" vertex="1" parent="1"><mxGeometry x="${n.x + b.l}" y="${n.y + b.t}" width="${b.r - b.l}" height="${b.b - b.t}" as="geometry"/></mxCell>`,
      );
      continue;
    }
    const id = iconOrFallback(n.icon).id;
    const img =
      "data:image/svg+xml," +
      base64Utf8(coloredIconSvg(id, opts.dataOf(id), st));
    const style = `shape=image;html=1;aspect=fixed;imageAspect=0;verticalLabelPosition=bottom;verticalAlign=top;labelBackgroundColor=none;fontSize=12;fontColor=#1f2328;image=${img};`;
    const k = iconScale(n);
    cells.push(
      `<mxCell id="${xmlAttr(cid(n.id))}" value="${xmlAttr(htmlLabel(n.label))}" style="${xmlAttr(style)}" vertex="1" parent="1"><mxGeometry x="${n.x - 24 * k}" y="${n.y - 24 * k}" width="${48 * k}" height="${48 * k}" as="geometry"/></mxCell>`,
    );
  }
  for (const e of doc.edges) {
    const style = `${e.route === "elbow" ? "edgeStyle=orthogonalEdgeStyle;" : ""}rounded=0;html=1;strokeColor=#57606a;strokeWidth=1.5;fontSize=11;fontColor=#1f2328;labelBackgroundColor=#ffffff;endArrow=${e.arrow === "none" ? "none" : "classic"};startArrow=${e.arrow === "both" ? "classic" : "none"};dashed=${e.style === "dashed" ? 1 : 0};`;
    cells.push(
      `<mxCell id="${xmlAttr(cid(e.id))}" value="${xmlAttr(htmlLabel(e.label))}" style="${xmlAttr(style)}" edge="1" parent="1" source="${xmlAttr(cid(e.from))}" target="${xmlAttr(cid(e.to))}"><mxGeometry relative="1" as="geometry"/></mxCell>`,
    );
  }
  const cs = st.credit ? creditsFor(usedIconIds(doc)) : [];
  const b = bounds(doc);
  if (cs.length && b) {
    cells.push(
      `<mxCell id="credit" value="${xmlAttr(creditLine(cs))}" tooltip="${xmlAttr(cs.map((c) => c.long).join(" "))}" style="text;html=1;align=right;verticalAlign=middle;fontSize=10;fontColor=#8c959f;" vertex="1" parent="1"><mxGeometry x="${b.x + b.w - 420}" y="${b.y + b.h + 12}" width="420" height="20" as="geometry"/></mxCell>`,
    );
  }
  return `<mxfile host="arch-diagram" type="device"><diagram id="cf-diagram" name="構成図"><mxGraphModel grid="1" gridSize="16" guides="1" tooltips="1" connect="1" arrows="1" page="0" math="0" shadow="0"><root>${cells.join("")}</root></mxGraphModel></diagram></mxfile>`;
}

/** ライブラリの並び（既存エディターと同じ：Cloudflare → GitHub → ロゴ → Octicons 全件 → 汎用） */
const libraryRank = (ic: IconEntry): number =>
  ic.family === "cloudflare"
    ? 0
    : ic.family === "simple-icons"
      ? 2
      : ic.family === "generic"
        ? 4
        : ic.category === OCTICONS_ALL_CATEGORY
          ? 3
          : 1;

/** draw.io 用アイコンライブラリ（全アイコン） */
export function buildDrawioLibrary(opts: DrawioOptions): string {
  const st = { ...DEFAULT_SETTINGS, ...opts.settings };
  const ordered = ICONS.map((ic, i) => ({ ic, i }))
    .sort((a, b) => libraryRank(a.ic) - libraryRank(b.ic) || a.i - b.i)
    .map((x) => x.ic);
  const items = ordered.map((ic) => ({
    data:
      "data:image/svg+xml;base64," +
      base64Utf8(coloredIconSvg(ic.id, opts.dataOf(ic.id), st)),
    w: 48,
    h: 48,
    title: ic.label,
    aspect: "fixed",
  }));
  return (
    "<mxlibrary>" +
    JSON.stringify(items).replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
    "</mxlibrary>"
  );
}
