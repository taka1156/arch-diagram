// 画面全体：テーマ・ツアー・タブ・キーボード・起動
import {
  DEFAULT_SETTINGS,
  GRID,
  editPayloadFromHash,
  getExample,
  normalizeDoc,
  parseJson,
} from "@arch-diagram/diagram-core";
import type { JsonObject, JsonValue } from "@arch-diagram/diagram-core";
import type { DriveStep, driver as createDriver } from "driver.js";
import {
  STORAGE_KEY,
  deleteSelection,
  duplicateSelection,
  nodeById,
  redo,
  renderAll,
  save,
  select,
  setConnectMode,
  snapshot,
  closeExportMenu,
  undo,
} from "./actions";
import {
  applyView,
  clampK,
  fitView,
  moveGroup,
  renderDefs,
  renderScene,
} from "./canvas";
import { canBlur, isElement } from "./dom";
import { PROBES, applyPaletteColors } from "./icons";
import { checkInput, dropNote, openFromHash, showIssues } from "./io";
import { installPaletteDrag } from "./palette-drag";
import { S, notify } from "./state";
import type { Tab, Theme } from "./state";
import { debounce, isNarrow, lsGet, lsSet, replaceUrl, toast } from "./util";

/* ---------- テーマ（自動 / ライト / ダーク） ---------- */
const THEME_KEY = "webtools:theme";
const THEMES: ReadonlySet<string> = new Set<Theme>(["auto", "light", "dark"]);
const isTheme = (v: string): v is Theme => THEMES.has(v);
const NEXT_THEME: Record<Theme, Theme> = {
  auto: "light",
  light: "dark",
  dark: "auto",
};
export const THEME_LABEL: Record<Theme, string> = {
  auto: "🌓 自動",
  light: "☀️ ライト",
  dark: "🌙 ダーク",
};
export function applyTheme(t: Theme): void {
  S.theme = t;
  if (t === "auto") {
    document.documentElement.removeAttribute("data-theme");
  } else {
    document.documentElement.setAttribute("data-theme", t);
  }
  lsSet(THEME_KEY, t);
  notify("theme");
  document.dispatchEvent(new Event("themechange"));
}
export const cycleTheme = (): void => applyTheme(NEXT_THEME[S.theme]);

/* ---------- タブ ---------- */
export function showTab(name: Tab): void {
  const about = name === "about";
  S.tab = name;
  notify("tab");
  replaceUrl(location.pathname + location.search + (about ? "#about" : ""));
  if (!about) {
    requestAnimationFrame(renderDefs);
  }
}

/* ---------- 使い方ツアー（driver.js はツアーを開くときだけ読み込む） ---------- */
/** mono-kit の部品は外側が箱を持たない（display: contents）ので、中の最初の要素を指す */
const innerOf = (selector: string): Element | string =>
  document.querySelector(selector)?.shadowRoot?.firstElementChild ?? selector;
const tourSteps = (): Array<DriveStep> => [
  {
    popover: {
      title: "Arch Diagram",
      description:
        "Cloudflare・GitHub・フレームワークのアイコンを並べて線で繋ぎ、構成図を作ります。データはこのブラウザの中だけに保存され、外部には送りません。",
    },
  },
  {
    element: "#palette",
    popover: {
      title: "① アイコン",
      description:
        "キャンバスへドラッグして置きます。タップ（クリック）や素早いフリックでも中央に追加できます。上の欄で名前を絞り込めます。「フロントエンド・ツール」「AI・エージェント」「言語・ランタイム」「パッケージ・ドキュメント」「Web 標準」には各ロゴ、いちばん下の「Octicons（すべて）」には GitHub のアイコンが全部入っています（スマホは検索すると出ます）。",
      side: isNarrow() ? "top" : "right",
      align: "start",
    },
  },
  {
    element: "#canvasWrap",
    popover: {
      title: "キャンバス",
      description:
        "アイコンはドラッグで移動。何もないところのドラッグで画面を動かし、2 本指や Ctrl+ホイールで拡大縮小します。選んだアイコンの右の ＋ を別のアイコンまでドラッグすると線で繋がります。",
      side: "top",
      align: "center",
    },
  },
  {
    element: innerOf("#btnConnect"),
    popover: {
      title: "🔗 接続モード",
      description:
        "スマホ向け。オンにして 2 つのアイコンを順にタップすると線で繋がります。",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: innerOf("#btnFrame"),
    popover: {
      title: "▭ 枠",
      description:
        "「Cloudflare」「社内ネットワーク」などのグループを囲む枠です。枠を動かすと中のアイコンも一緒に動きます。",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: isNarrow() ? innerOf("#btnSettings") : "#inspector",
    popover: {
      title: "② 設定",
      description:
        "選んだもののラベル・線の種類・矢印・枠の色などを変えます。何も選んでいないときはアイコンの色などの全体設定です。",
      side: isNarrow() ? "bottom" : "left",
      align: "start",
    },
  },
  {
    element: innerOf("#exportMenu"),
    popover: {
      title: "書き出し",
      description:
        "SVG / PNG / draw.io ファイル / Mermaid に書き出せます。draw.io 用のアイコンライブラリや、アイコン URL の一覧（Claude などに渡す用）も出せます。",
      side: "bottom",
      align: "end",
    },
  },
  {
    element: innerOf("#tabAbout"),
    popover: {
      title: "ℹ️ アイコンのライセンス",
      description:
        "アイコンの出典・ライセンス・商標の説明です。書き出した図を公開する前に読んでください。",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: innerOf("#btnTheme"),
    popover: {
      title: "ライト / ダーク",
      description: "「自動」「ライト」「ダーク」を順に切り替えます。",
      side: "bottom",
      align: "end",
    },
  },
  {
    element: innerOf("#btnHelp"),
    popover: {
      title: "ツアーをもう一度",
      description:
        "このボタンでいつでも再表示できます。URLに ?onBoarding=1 を付けて開いても始まります。",
      side: "bottom",
      align: "end",
    },
  },
];
export async function runTour(): Promise<void> {
  let driver: typeof createDriver;
  try {
    [{ driver }] = await Promise.all([
      import("driver.js"),
      import("driver.js/dist/driver.css"),
    ]);
  } catch {
    toast("ツアーの読み込みに失敗しました");
    return;
  }
  driver({
    showProgress: true,
    allowClose: true,
    nextBtnText: "次へ",
    prevBtnText: "戻る",
    doneBtnText: "完了",
    progressText: "{{current}} / {{total}}",
    steps: tourSteps(),
  }).drive();
}

/* ---------- キーボード ---------- */
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
function onKeyDown(ev: KeyboardEvent): void {
  const target = isElement(ev.target) ? ev.target : null;
  const typing = target?.closest("input, textarea, select, [contenteditable]");
  if (ev.key === "Escape") {
    if (typing) {
      if (target && canBlur(target)) {
        target.blur();
      }
      return;
    }
    if (S.connectMode) {
      setConnectMode(false);
    } else {
      select(null);
    }
    return;
  }
  if (typing) {
    return;
  }
  const mod = ev.ctrlKey || ev.metaKey;
  const key = ev.key.toLowerCase();
  if (mod && key === "z") {
    ev.preventDefault();
    if (ev.shiftKey) {
      redo();
    } else {
      undo();
    }
    return;
  }
  if (mod && key === "y") {
    ev.preventDefault();
    redo();
    return;
  }
  if (mod && key === "d") {
    ev.preventDefault();
    duplicateSelection();
    return;
  }
  if (ev.key === "Delete" || ev.key === "Backspace") {
    if (S.sel) {
      ev.preventDefault();
      deleteSelection();
    }
    return;
  }
  if (!mod && key === "c") {
    setConnectMode(!S.connectMode);
    return;
  }
  const dir = ARROWS[ev.key];
  const n =
    dir && S.sel && S.sel.kind === "node" ? nodeById(S.sel.id) : undefined;
  if (dir && n) {
    ev.preventDefault();
    const st = ev.shiftKey ? GRID * 4 : GRID;
    snapshot();
    for (const m of moveGroup(n)) {
      m.x += dir[0] * st;
      m.y += dir[1] * st;
    }
    renderScene();
    save();
  }
}

/* ---------- 起動 ---------- */
// 初期図は core の作例の1件目（既存エディターの初期図と同じ）
const sampleDoc = () => {
  const ex = getExample("cloudflare-basic");
  return ex
    ? normalizeDoc(ex.diagram.doc, { snap: false })
    : { nodes: [], edges: [] };
};

/** 保存されている図（読めなければ null） */
function readSaved(): JsonValue {
  try {
    return parseJson(lsGet(STORAGE_KEY, "null"));
  } catch {
    return null;
  }
}
const isJsonObject = (v: JsonValue | undefined): v is JsonObject =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** App を描いたあとに1回呼ぶ。戻り値で document・window に付けたリスナーを外す（テスト・HMR 用） */
export function start(): () => void {
  const ac = new AbortController();
  const signal = ac.signal;
  const t = lsGet(THEME_KEY, "auto");
  applyTheme(isTheme(t) ? t : "auto");

  document.addEventListener("keydown", onKeyDown, { signal });
  document.addEventListener(
    "pointerdown",
    (ev) => {
      if (!(isElement(ev.target) && ev.target.closest("#exportMenu"))) {
        closeExportMenu();
      }
    },
    { signal },
  );
  window.addEventListener(
    "resize",
    debounce(() => renderDefs(), 100),
    { signal },
  );
  window.addEventListener(
    "hashchange",
    () => {
      // 開いているページに編集URLを貼ったとき
      if (editPayloadFromHash(location.hash) !== null) {
        openFromHash({ ask: true });
        showTab("editor");
        return;
      }
      showTab(location.hash === "#about" ? "about" : "editor");
    },
    { signal },
  );
  installPaletteDrag(signal);

  const saved = readSaved();
  const savedObj = isJsonObject(saved) ? saved : undefined;
  const r = saved ? checkInput(saved) : null;
  S.doc = r && r.doc ? r.doc : sampleDoc();
  // 図が壊れていても設定は引き継ぐので、空の図に載せて設定だけを検査する
  const savedSettings = savedObj?.["settings"];
  if (savedSettings) {
    const checked = checkInput({
      v: 1,
      doc: { nodes: [], edges: [] },
      settings: savedSettings,
    });
    if (checked.doc) {
      S.settings = { ...DEFAULT_SETTINGS, ...checked.settings };
    }
  }
  applyPaletteColors();
  renderAll();
  if (r && r.issues.length) {
    showIssues(
      r.doc
        ? dropNote(r.issues)
        : "保存されていた図を読み込めませんでした（初期図を表示しています）",
      r.issues,
    );
  }
  // 編集URL（#d=...）で開いたとき。保存されている図が無ければ確認しない
  const fromUrl = openFromHash({ ask: !!(r && r.doc) });
  const savedView = savedObj?.["view"];
  const v = isJsonObject(savedView) ? savedView : undefined;
  if (!fromUrl && v && Number.isFinite(Number(v["k"]))) {
    S.view = {
      x: Number(v["x"]) || 0,
      y: Number(v["y"]) || 0,
      k: clampK(Number(v["k"])),
    };
    applyView();
  } else if (!fromUrl) {
    requestAnimationFrame(fitView);
  }
  if (location.hash === "#about") {
    showTab("about");
  }

  // アイコンの読み込み失敗を画面に出す（無言で壊れない）
  for (const src of PROBES) {
    const probe = new Image();
    probe.onerror = () =>
      toast("アイコンの読み込みに失敗しました（" + src + "）");
    probe.src = src;
  }

  // ?onBoarding=1 で開いたらツアーを始める
  const params = new URLSearchParams(location.search);
  if (params.get("onBoarding") === "1") {
    params.delete("onBoarding");
    const qs = params.toString();
    replaceUrl(location.pathname + (qs ? "?" + qs : "") + location.hash);
    if (document.readyState === "complete") {
      void runTour();
    } else {
      window.addEventListener("load", () => void runTour(), { signal });
    }
  }
  return () => ac.abort();
}
