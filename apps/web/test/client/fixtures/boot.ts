// エディター全体（部品）を描いて起動する。部品の表示の分岐を見るテストで使う
import { vi } from "vite-plus/test";
import { fresh } from "./fresh";
import type { Mods } from "./fresh";

export type Booted = Mods & { stop: () => void; root: HTMLElement };

/** 描き直し（hono/jsx/dom の更新）を待つ */
export const flush = () =>
  new Promise((r) => {
    setTimeout(r, 30);
  });

export async function boot(saved?: unknown): Promise<Booted> {
  const m = await fresh();
  const { mount } = await import("../../../src/client/main");
  // await のあとに書く（前のテストが予約した保存に上書きされないように）
  if (saved !== undefined) {
    localStorage.setItem("webtools:cf_diagram", JSON.stringify(saved));
  }
  vi.stubGlobal("confirm", () => true);
  const root = document.createElement("div");
  root.id = "app";
  document.body.append(root);
  const stop = mount(root);
  await flush();
  return { ...m, stop, root };
}

export const $ = <T extends Element = HTMLElement>(s: string): T => {
  const el = document.querySelector<T>(s);
  if (!el) {
    throw new Error("見つからない: " + s);
  }
  return el;
};
