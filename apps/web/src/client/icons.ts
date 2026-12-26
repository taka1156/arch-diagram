// アイコン（メタデータは core のカタログ。画像は npm パッケージと public/icons/ の無加工のファイル）
import {
  ICONS as CATALOG_ICONS,
  OCTICONS_ALL_CATEGORY,
  genericSvg,
  getIcon,
  isDarkHex,
  svgDataUri,
} from "@arch-diagram/diagram-core";
import type { IconFamily } from "@arch-diagram/diagram-core";
import { ICON_URLS } from "virtual:icon-assets";
import { S } from "./state";

export type IconGroup = "cf" | "gh" | "brand" | "gen";
export interface EditorIcon {
  id: string;
  label: string;
  cat: string;
  group: IconGroup;
  logo: boolean;
  hex?: string;
  kw?: string;
  generic: boolean;
  svg?: string;
  url?: string;
}

/** カタログの file → 配信 URL（virtual:icon-assets が作る） */
const fileUrl = (file: string | undefined): string => {
  const u = file ? ICON_URLS[file] : undefined;
  if (!u) {
    throw new Error("アイコンの URL がありません: " + file);
  }
  return u;
};
const fileOf = (id: string): string | undefined => getIcon(id)?.file;

/** 読み込み確認に使う、各素材の代表のアイコン */
export const PROBES = [
  fileUrl(fileOf("workers")),
  fileUrl(fileOf("gh-github")),
  fileUrl(fileOf("si-react")),
] as const;

export const OCT_CAT = OCTICONS_ALL_CATEGORY;
const GROUP_OF: Record<IconFamily, IconGroup> = {
  cloudflare: "cf",
  octicons: "gh",
  "simple-icons": "brand",
  generic: "gen",
};
export const ICONS: Record<string, EditorIcon> = {};
/** [カテゴリ, [[id, label], ...]]（カタログの並び順のまま。Octicons のすべては OCT_IDS） */
export const PAL_GROUPS: Array<[string, Array<[string, string]>]> = [];
export const OCT_IDS: Array<string> = [];
for (const ic of CATALOG_ICONS) {
  const generic = ic.family === "generic";
  ICONS[ic.id] = {
    id: ic.id,
    label: ic.label,
    cat: ic.category,
    group: GROUP_OF[ic.family],
    logo: !!ic.logo,
    hex: ic.hex,
    kw: ic.keywords,
    generic,
    svg: generic && ic.svg ? genericSvg(ic.svg) : undefined,
    url: generic ? undefined : fileUrl(ic.file),
  };
  if (ic.category === OCT_CAT) {
    OCT_IDS.push(ic.id);
    continue;
  }
  let g = PAL_GROUPS.at(-1);
  if (!g || g[0] !== ic.category) {
    PAL_GROUPS.push((g = [ic.category, []]));
  }
  g[1].push([ic.id, ic.label]);
}

export const iconOf = (id: string): EditorIcon | undefined => ICONS[id];
export const iconUrl = (id: string): string => {
  const ic = ICONS[id];
  if (!ic) {
    return "";
  }
  return ic.generic ? svgDataUri(ic.svg ?? "") : (ic.url ?? "");
};

// 書き出し用：アイコンを data: URI にする（同じサイトから fetch。ファイルを直接開いた場合は失敗する）
const dataCache: Record<string, string> = {};
async function iconData(id: string): Promise<string> {
  const cached = dataCache[id];
  if (cached) {
    return cached;
  }
  const ic = ICONS[id];
  if (!ic) {
    throw new Error("不明なアイコン: " + id);
  }
  if (ic.generic) {
    return (dataCache[id] = iconUrl(id));
  }
  const r = await fetch(ic.url ?? "");
  if (!r.ok) {
    throw new Error("HTTP " + r.status);
  }
  return (dataCache[id] = svgDataUri(await r.text()));
}
export async function loadAllIcons(ids: Array<string>): Promise<void> {
  try {
    await Promise.all([...new Set(ids)].map(iconData));
  } catch (error) {
    throw new Error(
      location.protocol === "file:"
        ? "アイコンを読み込めません。ファイルを直接開いている場合は、Web サーバー経由（公開ページなど）で開いてください"
        : "アイコンの読み込みに失敗しました（" +
            (error instanceof Error ? error.message : String(error)) +
            "）",
      { cause: error },
    );
  }
}
export const dataOf = (id: string): string => dataCache[id] ?? "";

export const ghColorScreen = (): string =>
  S.settings.ghColor === "auto" ? "var(--text)" : S.settings.ghColor;
// ブランドのロゴ：ほぼ黒のロゴはダーク表示で白にする。それ以外はブランドの色
export const brandScreen = (ic: EditorIcon): string => {
  const hex = ic.hex ?? "#000000";
  return isDarkHex(hex) ? "var(--logo)" : hex;
};

/** パレットの色（CSS 変数）を設定に合わせる */
export function applyPaletteColors(): void {
  const st = document.documentElement.style;
  st.setProperty("--cf-color", S.settings.iconColor);
  st.setProperty("--gen-color", S.settings.genericColor);
  st.setProperty("--gh-color", ghColorScreen());
}
