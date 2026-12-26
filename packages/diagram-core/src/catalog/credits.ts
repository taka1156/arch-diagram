// 出典ごとのクレジット文言（既存エディターの CREDITS と同じ）
import { getIcon } from "./catalog";

export type CreditKey = "cf" | "gh" | "brand" | "yarn" | "vue";

export interface Credit {
  short: string;
  long: string;
}

export const CF_ICON_SOURCE =
  "https://github.com/cloudflare/cloudflare-docs/tree/63684d34f7e1c5d0b464535441cbd6bc2d7d11a2/src/icons";

export const CREDITS: Record<CreditKey, Credit> = {
  cf: {
    short: "Cloudflare Developer Documentation (CC BY 4.0, recolored)",
    long:
      "Cloudflare icons: Cloudflare Developer Documentation, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), recolored. Source: " +
      CF_ICON_SOURCE +
      ". Cloudflare and the Cloudflare logo are trademarks of Cloudflare, Inc.",
  },
  gh: {
    short: "GitHub Octicons (MIT)",
    long: "GitHub icons: Octicons, Copyright (c) GitHub Inc., MIT License (https://github.com/primer/octicons). GitHub and the GitHub logo are trademarks of GitHub, Inc.",
  },
  brand: {
    short: "Simple Icons (CC0)",
    long: "Logos: Simple Icons, CC0 1.0 (https://simpleicons.org); the Storybook, JavaScript and Deno icons are MIT. All logos are trademarks of their respective owners.",
  },
  yarn: {
    short: "Yarn logo: yarnpkg/assets (CC BY 4.0)",
    long: "Yarn logo: yarnpkg/assets (https://github.com/yarnpkg/assets), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), single-color version by Simple Icons.",
  },
  vue: {
    short: "Vue.js logo: vuejs/art (CC BY-NC-SA 4.0)",
    long: "Vue.js logo: vuejs/art (https://github.com/vuejs/art), CC BY-NC-SA 4.0 (https://creativecommons.org/licenses/by-nc-sa/4.0/), single-color version by Simple Icons. A diagram that contains the Vue.js logo is shared under the same license.",
  },
};

const ORDER: Array<CreditKey> = ["cf", "gh", "brand", "yarn", "vue"];

/** 図で使っているアイコンの出典（使っていない素材は書かない） */
export function creditsFor(iconIds: ReadonlyArray<string>): Array<Credit> {
  const keys = new Set<CreditKey>();
  for (const id of iconIds) {
    const ic = getIcon(id);
    if (!ic) {
      continue;
    }
    if (ic.family === "cloudflare") {
      keys.add("cf");
    } else if (ic.family === "octicons") {
      keys.add("gh");
    } else if (ic.family === "simple-icons") {
      keys.add("brand");
    }
  }
  if (iconIds.includes("si-vuedotjs")) {
    keys.add("vue");
  }
  if (iconIds.includes("si-yarn")) {
    keys.add("yarn");
  }
  return ORDER.filter((k) => keys.has(k)).map((k) => CREDITS[k]);
}

export const creditLine = (cs: ReadonlyArray<Credit>): string =>
  cs.length ? "Icons: " + cs.map((c) => c.short).join(" / ") : "";
