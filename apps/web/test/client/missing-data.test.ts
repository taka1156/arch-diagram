// @vitest-environment happy-dom
// ビルドが揃えるデータ（アイコンの配信 URL・カタログ・作例）が欠けたとき。そのモジュールをモックして再現する
import type { IconEntry } from "@arch-diagram/diagram-core";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { $, boot, flush } from "./fixtures/boot";
import type { Booted } from "./fixtures/boot";
import { fresh } from "./fixtures/fresh";

const CORE = "@arch-diagram/diagram-core";
const ICONS_MOD = "../../src/client/icons";
let m: Booted | undefined;

afterEach(async () => {
  m?.stop();
  m = undefined;
  await new Promise((r) => {
    setTimeout(r, 350);
  });
  vi.doUnmock(CORE);
  vi.doUnmock("virtual:icon-assets");
  vi.doUnmock(ICONS_MOD);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("ビルドが揃えるデータが欠けたとき", () => {
  it("アイコンの配信 URL が無ければ、読み込みの時点で止める", async () => {
    vi.doMock("virtual:icon-assets", () => ({ ICON_URLS: {} }));
    await expect(fresh()).rejects.toThrow("アイコンの URL がありません: ");
  });
  it("カタログに file の無い（汎用でない）アイコンがあれば、読み込みの時点で止める", async () => {
    vi.doMock(import("@arch-diagram/diagram-core"), async (orig) => {
      const c = await orig();
      const noFile: IconEntry = {
        id: "cf-nofile",
        label: "無",
        category: "テスト",
        family: "cloudflare",
      };
      return { ...c, ICONS: [...c.ICONS, noFile] };
    });
    await expect(fresh()).rejects.toThrow(
      "アイコンの URL がありません: undefined",
    );
  });
  it("SVG の無い汎用アイコンは、空の SVG の data URI", async () => {
    vi.doMock(import("@arch-diagram/diagram-core"), async (orig) => {
      const c = await orig();
      const empty: IconEntry = {
        id: "gen-empty",
        label: "空",
        category: "テスト",
        family: "generic",
      };
      return { ...c, ICONS: [...c.ICONS, empty] };
    });
    const { icons } = await fresh();
    expect(icons.iconUrl("gen-empty")).toBe("data:image/svg+xml;base64,");
  });
  it("作例が無ければ、初期の図は空", async () => {
    vi.doMock(import("@arch-diagram/diagram-core"), async (orig) => ({
      ...(await orig()),
      getExample: () => undefined,
    }));
    m = await boot();
    expect(m.S.doc).toEqual({ nodes: [], edges: [] });
  });
  it("パレットの並び・Octicons 全件にカタログに無い id があれば、その項目は出さない", async () => {
    vi.doMock(import("../../src/client/icons"), async (orig) => {
      const o = await orig();
      const extra: [string, Array<[string, string]>] = [
        "テスト",
        [["missing", "無い"]],
      ];
      return {
        ...o,
        PAL_GROUPS: [...o.PAL_GROUPS, extra],
        OCT_IDS: [...o.OCT_IDS, "missing"],
      };
    });
    m = await boot();
    $("#palMore").click();
    await flush();
    expect(
      document.querySelector('.pal-item[data-icon="workers"]'),
    ).not.toBeNull();
    expect(
      document.querySelector(`.pal-item[data-icon="${m.icons.OCT_IDS[0]}"]`),
    ).not.toBeNull();
    expect(document.querySelector('.pal-item[data-icon="missing"]')).toBeNull();
  });
});
