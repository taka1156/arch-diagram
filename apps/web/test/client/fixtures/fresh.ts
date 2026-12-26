// クライアントのモジュールは状態（S・タイマー・キャッシュ）をモジュールの中に持つので、
// テストごとに読み直して、まっさらな状態から始める
import { vi } from "vite-plus/test";

export async function fresh() {
  vi.resetModules();
  document.body.innerHTML = "";
  document.documentElement.removeAttribute("data-theme");
  localStorage.clear();
  history.replaceState(null, "", "/");
  const [state, util, actions, canvas, icons, io, shell, paletteDrag] =
    await Promise.all([
      import("../../../src/client/state"),
      import("../../../src/client/util"),
      import("../../../src/client/actions"),
      import("../../../src/client/canvas"),
      import("../../../src/client/icons"),
      import("../../../src/client/io"),
      import("../../../src/client/shell"),
      import("../../../src/client/palette-drag"),
    ]);
  return {
    S: state.S,
    state,
    util,
    actions,
    canvas,
    icons,
    io,
    shell,
    paletteDrag,
  };
}
export type Mods = Awaited<ReturnType<typeof fresh>>;
