// 見出しの構成：決めた節が、決めた順にそろっていて、中身が空でないこと
import { lintRule } from "unified-lint-rule";
import { sectionsOf } from "./sections.js";

/**
 * @typedef {import('mdast').Root} Root
 * @typedef {{ title: string, required?: boolean }} SectionSpec
 * @typedef {{ sections?: SectionSpec[] }} Options
 */

/** @type {SectionSpec[]} */
export const DEFAULT_SECTIONS = [
  { title: "状況" },
  { title: "検討した案" },
  { title: "決定" },
  { title: "結果" },
];

const remarkLintAdrSections = lintRule(
  "remark-lint:adr-sections",
  /**
   * @param {Root} tree
   * @param {import('vfile').VFile} file
   * @param {Options | null | undefined} options
   */
  (tree, file, options) => {
    const specs = options?.sections ?? DEFAULT_SECTIONS;
    const all = sectionsOf(tree);

    const first = all[0];
    if (!first || first.heading.depth !== 1) {
      file.message(
        "最初の見出しは、タイトル（`# `）にしてください",
        first?.heading,
      );
    }

    for (const s of all) {
      if (s.content.length === 0) {
        file.message(`「${s.title}」の中身がありません`, s.heading);
      }
    }

    const level2 = all.filter((s) => s.heading.depth === 2);
    /** ここまでに出た節の、決めた順での最大の位置 */
    let last = -1;
    /** @type {Set<string>} */
    const seen = new Set();
    for (const s of level2) {
      const at = specs.findIndex((x) => x.title === s.title);
      if (at === -1) {
        file.message(
          `「${s.title}」は決められた節ではありません（使えるのは ${specs.map((x) => x.title).join("・")}）`,
          s.heading,
        );
        continue;
      }
      if (seen.has(s.title)) {
        file.message(`「${s.title}」が2回以上あります`, s.heading);
      } else if (at < last) {
        file.message(
          `「${s.title}」は「${specs[last]?.title}」より前に置いてください`,
          s.heading,
        );
      }
      seen.add(s.title);
      last = Math.max(last, at);
    }

    for (const x of specs) {
      if (x.required === false || seen.has(x.title)) {
        continue;
      }
      const wrong = all.find((s) => s.title === x.title);
      file.message(
        wrong
          ? `「${x.title}」は \`## \` の見出しにしてください`
          : `「${x.title}」の節がありません`,
        wrong?.heading,
      );
    }
  },
);

export default remarkLintAdrSections;
