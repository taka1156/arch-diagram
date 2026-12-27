import { DEFAULT_SETTINGS } from "@arch-diagram/diagram-core";
import type { DiagramDoc, Issue } from "@arch-diagram/diagram-core";
// エディターの状態。図・設定・表示位置などは1つのオブジェクトに持ち、変えた側が notify で知らせる。
// キャンバスの中身（core が組み立てる SVG 文字列）は canvas.ts が直接差し込むので、ここでは通知しない
import { useSyncExternalStore } from "hono/jsx";

export type Selection = { kind: "node" | "edge"; id: string };
export interface View {
  x: number;
  y: number;
  k: number;
}
export type Theme = "auto" | "light" | "dark";
export type Tab = "editor" | "about";

export const S = {
  doc: { nodes: [], edges: [] } as DiagramDoc,
  settings: { ...DEFAULT_SETTINGS },
  view: { x: 0, y: 0, k: 1 },
  sel: null as Selection | null,
  connectMode: false,
  /** 接続モードで最初にタップしたノード */
  pending: null as string | null,
  hoverId: null as string | null,
  tmpLine: null as { x1: number; y1: number; x2: number; y2: number } | null,
  undoStack: [] as Array<DiagramDoc>,
  redoStack: [] as Array<DiagramDoc>,
  theme: "auto" as Theme,
  tab: "editor" as Tab,
  /** スマホ表示でプロパティ欄を閉じているか（PC では CSS が無視する） */
  inspectorClosed: true,
  issues: null as { title: string; list: Array<Issue> } | null,
  toast: { msg: "", show: false },
  palette: { query: "", moreOpen: false },
};

/** 画面のどの部分が変わったか。部品は見たい種類だけを購読する */
export type Kind =
  | "inspector"
  | "history"
  | "mode"
  | "issues"
  | "toast"
  | "tab"
  | "theme"
  | "panel"
  | "palette";

const versions: Record<Kind, number> = {
  inspector: 0,
  history: 0,
  mode: 0,
  issues: 0,
  toast: 0,
  tab: 0,
  theme: 0,
  panel: 0,
  palette: 0,
};
const listeners = new Set<() => void>();

export function notify(...kinds: Array<Kind>): void {
  for (const k of kinds) {
    versions[k]++;
  }
  for (const l of listeners) {
    l();
  }
}

const subscribe = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** kinds のどれかが変わったら、呼んだ部品を描き直す */
export const useVersion = (...kinds: Array<Kind>): string =>
  useSyncExternalStore(subscribe, () =>
    kinds.map((k) => versions[k]).join(","),
  );
