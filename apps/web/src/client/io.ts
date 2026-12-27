// 読み込み（JSON・編集URL）と書き出し。検証と組み立ては core、ファイル保存と PNG 化はここ
import {
  APP_ID,
  CF_ICON_SOURCE,
  SCHEMA_VERSION,
  buildDrawio,
  buildDrawioLibrary,
  buildExportSvg,
  decodeDiagram,
  editPayloadFromHash,
  migrate,
  normalizeDoc,
  toMermaid,
  usedIconIds,
  validate,
} from "@arch-diagram/diagram-core";
import type {
  DiagramDoc,
  DiagramSettings,
  Issue,
} from "@arch-diagram/diagram-core";
import {
  closeExportMenu,
  clearAll,
  renderAll,
  save,
  snapshot,
} from "./actions";
import { fitView } from "./canvas";
import {
  ICONS,
  OCT_CAT,
  OCT_IDS,
  applyPaletteColors,
  dataOf,
  loadAllIcons,
} from "./icons";
import { S, notify } from "./state";
import { copyText, download, replaceUrl, stamp, toast } from "./util";

/* ---------- 読み込み（読み込めない要素は黙って捨てずに表示する） ---------- */
export function showIssues(title: string, issues: Array<Issue>): void {
  S.issues = issues.length ? { title, list: issues } : null;
  notify("issues");
}
export function closeIssues(): void {
  S.issues = null;
  notify("issues");
}

export type CheckResult =
  | {
      doc: DiagramDoc;
      settings?: Partial<DiagramSettings>;
      issues: Array<Issue>;
    }
  | { doc: null; error: string; issues: Array<Issue> };
/**
 * 読み込んだ JSON を検査して、エディターで使える図にする。
 * 構造の問題がある要素は除いて読み込み、その内容を issues として返す（レイアウトの注意はここでは出さない）。
 */
export function checkInput(data: unknown): CheckResult {
  const r = validate(migrate(data), { layout: false });
  if (!r.usable) {
    return {
      doc: null,
      error: r.issues.map((i) => i.message).join(" "),
      issues: r.issues,
    };
  }
  return {
    doc: normalizeDoc(r.usable.doc, { snap: false }),
    settings: r.usable.settings,
    issues: r.issues,
  };
}
export const dropNote = (issues: Array<Issue>): string =>
  `読み込めなかった要素があります（${issues.length} 件。その要素を除いて読み込みました）`;

function adoptColors(st: Partial<DiagramSettings> | undefined): void {
  if (!st) {
    return;
  }
  S.settings.iconColor = st.iconColor || S.settings.iconColor;
  S.settings.genericColor = st.genericColor || S.settings.genericColor;
}

export async function openJSON(file: File): Promise<void> {
  try {
    let data: unknown;
    try {
      data = JSON.parse(await file.text());
    } catch {
      throw new Error("JSON として読めません");
    }
    const r = checkInput(data);
    if (!r.doc) {
      throw new Error(r.error);
    }
    snapshot();
    S.doc = r.doc;
    S.sel = null;
    S.pending = null;
    adoptColors(r.settings);
    applyPaletteColors();
    renderAll();
    fitView();
    save();
    showIssues(dropNote(r.issues), r.issues);
    toast("読み込みました");
  } catch (error) {
    toast(
      "読み込めませんでした：" +
        (error instanceof Error ? error.message : String(error)),
    );
  }
}

/* ---------- 編集URL（#d=...）から開く ---------- */
const clearEditHash = (): void =>
  replaceUrl(location.pathname + location.search);
/**
 * URL のハッシュに図があれば開く。いまの図（このブラウザに保存されている図）が空でなく、
 * URL の図と違うときは、上書きしてよいか確認する（OK で URL の図、キャンセルでいまの図のまま）。
 * どちらでも、読み込んだあとハッシュは消す（再読み込みで再び確認しないように）。
 * @returns URL の図を開いたら true
 */
export function openFromHash({ ask }: { ask: boolean }): boolean {
  const payload = editPayloadFromHash(location.hash);
  if (payload === null) {
    return false;
  }
  clearEditHash();
  let r: CheckResult;
  try {
    r = checkInput(decodeDiagram(payload));
  } catch (error) {
    toast(
      "編集URLの図を開けませんでした：" +
        (error instanceof Error ? error.message : String(error)),
    );
    return false;
  }
  if (!r.doc) {
    toast("編集URLの図を開けませんでした：" + r.error);
    showIssues("編集URLの図を開けませんでした", r.issues);
    return false;
  }
  const same =
    JSON.stringify(normalizeDoc(S.doc, { snap: false })) ===
    JSON.stringify(r.doc);
  if (
    ask &&
    S.doc.nodes.length &&
    !same &&
    !confirm(
      "編集URLの図を開きます。いまの図はこの図で置き換えられます（「元に戻す」で戻せます）。\n\nOK：URL の図を開く\nキャンセル：いまの図のまま",
    )
  ) {
    toast("いまの図のままにしました");
    return false;
  }
  if (!same) {
    snapshot();
  }
  S.doc = r.doc;
  S.sel = null;
  S.pending = null;
  applyPaletteColors();
  renderAll();
  requestAnimationFrame(fitView);
  save();
  showIssues(dropNote(r.issues), r.issues);
  toast("編集URLの図を開きました");
  return true;
}

/* ---------- 書き出し ---------- */
const iconIds = (): Array<string> => usedIconIds(S.doc);
async function buildSVG(): Promise<{ svg: string; w: number; h: number }> {
  if (!S.doc.nodes.length) {
    throw new Error("図が空です");
  }
  await loadAllIcons(iconIds());
  return buildExportSvg(S.doc, { settings: S.settings, dataOf });
}
async function exportSVG(): Promise<void> {
  const { svg } = await buildSVG();
  download(
    new Blob([svg], { type: "image/svg+xml" }),
    `cf-diagram-${stamp()}.svg`,
  );
  toast("SVG を保存しました");
}
async function exportPNG(): Promise<void> {
  const { svg, w, h } = await buildSVG();
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement("canvas"),
      k = 2;
    c.width = w * k;
    c.height = h * k;
    const ctx = c.getContext("2d");
    if (!ctx) {
      throw new Error("PNG を作れませんでした");
    }
    const draw = () => {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
    };
    draw();
    // Safari：中の画像の読み込み待ち
    await new Promise((r) => {
      setTimeout(r, 120);
    });
    draw();
    const blob = await new Promise<Blob | null>((r) => {
      c.toBlob(r, "image/png");
    });
    if (!blob) {
      throw new Error("PNG を作れませんでした");
    }
    download(blob, `cf-diagram-${stamp()}.png`);
    toast("PNG を保存しました");
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function exportDrawio(): Promise<void> {
  if (!S.doc.nodes.length) {
    throw new Error("図が空です");
  }
  await loadAllIcons(iconIds());
  const xml = buildDrawio(S.doc, { settings: S.settings, dataOf });
  download(
    new Blob([xml], { type: "application/xml" }),
    `cf-diagram-${stamp()}.drawio`,
  );
  toast("draw.io ファイルを保存しました");
}
async function exportLibrary(): Promise<void> {
  await loadAllIcons(Object.keys(ICONS));
  const xml = buildDrawioLibrary({ settings: S.settings, dataOf });
  download(
    new Blob([xml], { type: "application/xml" }),
    "cloudflare-icons.drawio-library.xml",
  );
  toast(
    "ライブラリを保存しました（draw.io の「ファイル → ライブラリを開く」で読み込み）",
  );
}
function iconListMarkdown(): string {
  const rows = Object.values(ICONS)
    .filter((ic) => !ic.generic && ic.cat !== OCT_CAT)
    .map(
      (ic) =>
        `| ${ic.label} | ${ic.cat} | ${new URL(ic.url ?? "", location.href).href} |`,
    );
  return (
    `<!-- Cloudflare icons: Cloudflare Developer Documentation (CC BY 4.0) ${CF_ICON_SOURCE} / GitHub icons: Octicons (MIT) https://github.com/primer/octicons / Framework logos: Simple Icons (CC0) https://simpleicons.org（Vue.js のロゴは CC BY-NC-SA 4.0 https://github.com/vuejs/art）。ロゴ（GitHub・フレームワーク）は色を変えずに使う -->\n` +
    "| サービス | 分類 | URL（黒一色の SVG。draw.io では `shape=image;image=URL` で使える） |\n| --- | --- | --- |\n" +
    rows.join("\n") +
    "\n" +
    `\nほかの Octicons（${OCT_IDS.length} 個）は、パレットの「${OCT_CAT}」から使える。名前の一覧: https://primer.style/octicons/\n`
  );
}
function exportJSON(): void {
  const data = {
    app: APP_ID,
    v: SCHEMA_VERSION,
    doc: S.doc,
    settings: {
      iconColor: S.settings.iconColor,
      genericColor: S.settings.genericColor,
    },
  };
  download(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    `cf-diagram-${stamp()}.json`,
  );
  toast("JSON を保存しました");
}

export type ExportAction =
  | "svg"
  | "png"
  | "drawio"
  | "mermaid"
  | "json"
  | "open"
  | "library"
  | "iconlist"
  | "clear";

/** 書き出しメニューの項目。open は Toolbar がファイル選択を開く */
export async function runExportAction(
  act: ExportAction,
  openFile: () => void,
): Promise<void> {
  closeExportMenu();
  try {
    switch (act) {
      case "svg":
        await exportSVG();
        break;
      case "png":
        await exportPNG();
        break;
      case "drawio":
        await exportDrawio();
        break;
      case "mermaid":
        if (!S.doc.nodes.length) {
          throw new Error("図が空です");
        }
        await copyText(
          toMermaid(S.doc),
          "Mermaid をコピーしました（アイコンは含まれません）",
        );
        break;
      case "json":
        exportJSON();
        break;
      case "open":
        openFile();
        break;
      case "library":
        await exportLibrary();
        break;
      case "iconlist":
        await copyText(
          iconListMarkdown(),
          "アイコンの URL 一覧をコピーしました",
        );
        break;
      case "clear":
        clearAll();
        break;
    }
  } catch (error) {
    toast(error instanceof Error ? error.message : String(error));
  }
}

/** キャンバスにファイルを落としたとき */
export function openDroppedFile(f: File): void {
  if (/\.json$/i.test(f.name) || f.type === "application/json") {
    void openJSON(f);
  } else {
    toast("JSON ファイルを落としてください");
  }
}
