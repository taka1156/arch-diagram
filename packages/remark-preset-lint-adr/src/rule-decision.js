// 決定の書き方：選んだ案と理由が最初にあり、選んだ案が「検討した案」の一覧にあること
import { toString } from "mdast-util-to-string";
import { lintRule } from "unified-lint-rule";
import { sectionsOf } from "./sections.js";

/**
 * @typedef {import('mdast').Root} Root
 * @typedef {object} Options
 * @property {string} [optionsSection] 案を並べる節
 * @property {string} [decisionSection] 決定の節
 * @property {RegExp} [statement] 決定の書き出し。名前付きグループ option と reason を持つこと
 * @property {string} [statementExample] 書き出しの見本（メッセージに出す）
 * @property {string} [soleOptionNote] 案が1つだけのときに、節の中に要る断り書き
 */

export const DEFAULT_DECISION = {
  optionsSection: "検討した案",
  decisionSection: "決定",
  statement:
    /^選んだ案[:：]\s*「(?<option>.+?)」。\s*理由[:：]\s*(?<reason>\S.*)$/su,
  statementExample: "選んだ案: 「…」。理由: …",
  soleOptionNote: "ほかの案は比較していない",
};

/**
 * 一覧の1項目から案の名前を取り出す。「名前：説明」と書いてあれば、最初のコロンの前まで
 * @param {string} text
 */
const optionName = (text) => (text.split(/[:：]/)[0] ?? "").trim();

const remarkLintAdrDecision = lintRule(
  "remark-lint:adr-decision",
  /**
   * @param {Root} tree
   * @param {import('vfile').VFile} file
   * @param {Options | null | undefined} options
   */
  (tree, file, options) => {
    const o = { ...DEFAULT_DECISION, ...options };
    const sections = sectionsOf(tree);
    const listed = sections.find((s) => s.title === o.optionsSection);
    const decision = sections.find((s) => s.title === o.decisionSection);

    /** @type {string[]} */
    const names = [];
    if (listed) {
      for (const node of listed.content) {
        if (node.type === "list") {
          for (const item of node.children) {
            names.push(optionName(toString(item.children[0])));
          }
        }
      }
      if (names.length === 0) {
        file.message(
          `「${o.optionsSection}」に、案を箇条書きで並べてください`,
          listed.heading,
        );
      } else if (
        names.length === 1 &&
        !listed.content.some(
          (n) =>
            n.type === "paragraph" && toString(n).includes(o.soleOptionNote),
        )
      ) {
        file.message(
          `「${o.optionsSection}」の案が1つだけです。ほかの案を足すか、「${o.soleOptionNote}」と書いてください`,
          listed.heading,
        );
      }
    }

    // 節が無い・空のときは adr-sections が知らせる
    const first = decision?.content[0];
    if (!first) {
      return;
    }
    const m =
      first.type === "paragraph"
        ? o.statement.exec(toString(first).trim())
        : null;
    if (!m) {
      file.message(
        `「${o.decisionSection}」は「${o.statementExample}」で始めてください`,
        first,
      );
      return;
    }
    const chosen = m.groups?.option?.trim() ?? "";
    if (names.length > 0 && !names.includes(chosen)) {
      file.message(
        `選んだ案「${chosen}」が「${o.optionsSection}」の一覧にありません`,
        first,
      );
    }
  },
);

export default remarkLintAdrDecision;
