// アイコンカタログ（メタデータのみ。画像は apps/web が配る。Octicons と Simple Icons は npm パッケージ、Cloudflare は apps/web/public/icons/）
import iconsJson from "./icons.json" with { type: "json" };

export type IconFamily = "cloudflare" | "octicons" | "simple-icons" | "generic";

interface IconBase {
  id: string;
  label: string;
  category: string;
  /** icons ディレクトリからの相対パス（generic 以外） */
  file?: string;
  /** 色を変えないロゴ（GitHub ロゴ・Simple Icons） */
  logo?: boolean;
  /** 検索用キーワード（Octicons） */
  keywords?: string;
  /** 汎用アイコンの SVG 本体（viewBox 0 0 48 48 の中身） */
  svg?: string;
}
/** Simple Icons の1件。ブランド色が必ずある */
export interface BrandIconEntry extends IconBase {
  family: "simple-icons";
  /** ブランド色 */
  hex: string;
}
/** Simple Icons 以外の1件 */
export interface OtherIconEntry extends IconBase {
  family: Exclude<IconFamily, "simple-icons">;
  hex?: undefined;
}
/** icons.json の1件 */
export type IconEntry = BrandIconEntry | OtherIconEntry;

export interface IconLicense {
  /** SPDX 風の識別子 */
  license: string;
  /** 図に出典表示が必要か */
  attributionRequired: boolean;
  /** AI・利用者への注意 */
  note?: string;
}

const FAMILIES: ReadonlySet<string> = new Set<IconFamily>([
  "cloudflare",
  "octicons",
  "simple-icons",
  "generic",
]);
const isIconEntry = (v: unknown): v is IconEntry => {
  if (typeof v !== "object" || v === null) {
    return false;
  }
  const o = new Map<string, unknown>(Object.entries(v));
  const isStr = (k: string): boolean => typeof o.get(k) === "string";
  const isOpt = (k: string, type: "string" | "boolean"): boolean =>
    o.get(k) === undefined || typeof o.get(k) === type;
  const family = o.get("family");
  if (
    !isStr("id") ||
    !isStr("label") ||
    !isStr("category") ||
    typeof family !== "string" ||
    !FAMILIES.has(family) ||
    !isOpt("file", "string") ||
    !isOpt("logo", "boolean") ||
    !isOpt("keywords", "string") ||
    !isOpt("svg", "string")
  ) {
    return false;
  }
  return family === "simple-icons" ? isStr("hex") : o.get("hex") === undefined;
};
const catalogJson: ReadonlyArray<unknown> = iconsJson;
export const ICONS: ReadonlyArray<IconEntry> = catalogJson.map((v, i) => {
  if (!isIconEntry(v)) {
    throw new Error(`icons.json の ${i} 件目の形が違う`);
  }
  return v;
});
const BY_ID = new Map(ICONS.map((ic) => [ic.id, ic]));

export const OCTICONS_ALL_CATEGORY = "Octicons（すべて）";
/** 見つからないアイコンの代わりに描くアイコン */
export const FALLBACK_ICON = "g-cloud";

export const getIcon = (id: string): IconEntry | undefined => BY_ID.get(id);
export const hasIcon = (id: string): boolean => BY_ID.has(id);

const MIT_SI = new Set(["si-storybook", "si-javascript", "si-deno"]);

export function iconLicense(ic: IconEntry): IconLicense {
  switch (ic.family) {
    case "cloudflare":
      return { license: "CC-BY-4.0", attributionRequired: true };
    case "octicons":
      return { license: "MIT", attributionRequired: false };
    case "generic":
      return { license: "none", attributionRequired: false };
    case "simple-icons":
      if (ic.id === "si-vuedotjs") {
        return {
          license: "CC-BY-NC-SA-4.0",
          attributionRequired: true,
          note: "この図全体が CC BY-NC-SA 4.0（非営利・継承）になる。利用者が明示的に Vue.js を求めたときだけ使う",
        };
      }
      if (ic.id === "si-yarn") {
        return { license: "CC-BY-4.0", attributionRequired: true };
      }
      return {
        license: MIT_SI.has(ic.id) ? "MIT" : "CC0-1.0",
        attributionRequired: false,
      };
  }
}

/** 描画で使う色付けの系統（既存エディターの group と同じ） */
export type TintGroup = "cf" | "gh" | "brand" | "gen";
export const tintGroup = (ic: IconEntry): TintGroup =>
  ic.family === "cloudflare"
    ? "cf"
    : ic.family === "octicons"
      ? "gh"
      : ic.family === "simple-icons"
        ? "brand"
        : "gen";

/** 汎用アイコンの SVG 全体 */
export const genericSvg = (body: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="#000" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export interface CatalogQuery {
  /** ラベル・ID・カテゴリ・キーワードの部分一致（大文字小文字は区別しない） */
  query?: string;
  category?: string;
  family?: IconFamily;
  /** 「Octicons（すべて）」の約400件も含める */
  includeAllOcticons?: boolean;
}

/** AI に返すカタログの1件（画像・ファイルパスは含めない） */
export interface CatalogItem {
  id: string;
  label: string;
  category: string;
  family: IconFamily;
  license: string;
  note?: string;
}

export function searchCatalog(q: CatalogQuery = {}): Array<CatalogItem> {
  const needle = q.query?.trim().toLowerCase();
  const all =
    q.includeAllOcticons || !!needle || q.category === OCTICONS_ALL_CATEGORY;
  const matches = (ic: IconEntry): boolean => {
    if (!all && ic.category === OCTICONS_ALL_CATEGORY) {
      return false;
    }
    if (q.category && ic.category !== q.category) {
      return false;
    }
    if (q.family && ic.family !== q.family) {
      return false;
    }
    if (needle) {
      const hay =
        `${ic.id} ${ic.label} ${ic.category} ${ic.keywords ?? ""}`.toLowerCase();
      if (!hay.includes(needle)) {
        return false;
      }
    }
    return true;
  };
  return ICONS.flatMap((ic) => {
    if (!matches(ic)) {
      return [];
    }
    const lic = iconLicense(ic);
    return [
      {
        id: ic.id,
        label: ic.label,
        category: ic.category,
        family: ic.family,
        license: lic.license,
        ...(lic.note ? { note: lic.note } : null),
      },
    ];
  });
}

export function categories(): Array<{ category: string; count: number }> {
  const m = new Map<string, number>();
  for (const ic of ICONS) {
    m.set(ic.category, (m.get(ic.category) ?? 0) + 1);
  }
  return [...m].map(([category, count]) => ({ category, count }));
}

/** 存在しないアイコンIDに近い候補（ラベル・ID の部分一致と編集距離） */
export function suggestIcons(id: string, limit = 3): Array<string> {
  const s = id.toLowerCase().replace(/^(si-|oct-|g-|gh-)/, "");
  if (!s) {
    return [];
  }
  const scored: Array<{ id: string; score: number }> = [];
  for (const ic of ICONS) {
    const cands = [
      ic.id.toLowerCase().replace(/^(si-|oct-|g-|gh-)/, ""),
      ic.label.toLowerCase(),
    ];
    let best = Infinity;
    for (const c of cands) {
      if (c === s) {
        best = 0;
      } else if (c.includes(s) || s.includes(c)) {
        best = Math.min(best, 1 + Math.abs(c.length - s.length) / 10);
      } else {
        best = Math.min(best, 2 + editDistance(c, s));
      }
    }
    // Octicons 全件は候補の優先度を下げる
    if (ic.category === OCTICONS_ALL_CATEGORY) {
      best += 0.5;
    }
    scored.push({ id: ic.id, score: best });
  }
  scored.sort((a, b) => a.score - b.score);
  return scored
    .filter((x) => x.score <= 2 + Math.max(2, s.length / 3))
    .slice(0, limit)
    .map((x) => x.id);
}

function editDistance(a: string, b: string): number {
  const dp = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0] ?? 0;
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j] ?? 0;
      dp[j] = Math.min(
        tmp + 1,
        (dp[j - 1] ?? 0) + 1,
        prev + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      prev = tmp;
    }
  }
  return dp[b.length] ?? 0;
}
