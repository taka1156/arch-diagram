// remark のプリセット。ADR のフォルダに置いた .remarkrc.mjs から読み込む
import remarkFrontmatter from "remark-frontmatter";
import remarkLint from "remark-lint";
import remarkLintNoMultipleToplevelHeadings from "remark-lint-no-multiple-toplevel-headings";
import remarkLintUnorderedListMarkerStyle from "remark-lint-unordered-list-marker-style";
import remarkLintAdrDecision from "./rule-decision.js";
import remarkLintAdrSections from "./rule-sections.js";

export { remarkLintAdrDecision, remarkLintAdrSections };

const remarkPresetLintAdr = {
  plugins: [
    remarkFrontmatter,
    remarkLint,
    remarkLintNoMultipleToplevelHeadings,
    // `-` は否定にも見えるので、MADR に合わせて `*` にそろえる
    /** @type {[typeof remarkLintUnorderedListMarkerStyle, '*']} */ ([
      remarkLintUnorderedListMarkerStyle,
      "*",
    ]),
    remarkLintAdrSections,
    remarkLintAdrDecision,
  ],
};

export default remarkPresetLintAdr;
