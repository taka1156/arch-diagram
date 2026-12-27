// ADR の見出しと、その中身を取り出す道具
import { toString } from "mdast-util-to-string";

/**
 * @typedef {import('mdast').Root} Root
 * @typedef {import('mdast').Heading} Heading
 * @typedef {import('mdast').RootContent} RootContent
 * @typedef {{ title: string, heading: Heading, content: RootContent[] }} Section
 */

/**
 * コメントだけの HTML は、表示されないので中身に数えない
 * @param {RootContent} node
 */
const isComment = (node) =>
  node.type === "html" && /^\s*(<!--[\s\S]*?-->\s*)+$/.test(node.value);

/**
 * 見出しごとに、次の同じ階層以上の見出しまでを中身として返す（下の階層の見出しも中身に含む）
 * @param {Root} tree
 * @returns {Section[]}
 */
export function sectionsOf(tree) {
  /** @type {Section[]} */
  const sections = [];
  tree.children.forEach((node, i) => {
    if (node.type !== "heading") {
      return;
    }
    const rest = tree.children.slice(i + 1);
    const end = rest.findIndex(
      (n) => n.type === "heading" && n.depth <= node.depth,
    );
    const content = (end === -1 ? rest : rest.slice(0, end)).filter(
      (n) => !isComment(n),
    );
    sections.push({ title: toString(node).trim(), heading: node, content });
  });
  return sections;
}
