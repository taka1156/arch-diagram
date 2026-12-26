import { validate } from "@arch-diagram/diagram-core";
import type { ValidationResult } from "@arch-diagram/diagram-core";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { jsonResult, toToolIssue } from "../errors";
import { validateDiagramInput } from "../schemas";

/** 一度に返すエラーの上限（多すぎると直す順番が分かりにくくなる） */
export const MAX_REPORTED_ISSUES = 50;

/** 検証結果を AI 向けの形にする（構造の問題を先に並べる） */
export function reportOf(r: ValidationResult) {
  const sorted = [...r.issues].sort((a, b) =>
    a.kind === b.kind ? 0 : a.kind === "structure" ? -1 : 1,
  );
  const shown = sorted.slice(0, MAX_REPORTED_ISSUES);
  return {
    ok: r.ok,
    error_count: r.issues.length,
    ...(sorted.length > shown.length ? { truncated: true } : null),
    errors: shown.map(toToolIssue),
  };
}

export function registerValidateDiagram(server: McpServer): void {
  server.registerTool(
    "validate_diagram",
    {
      title: "図JSONの検査",
      description:
        "図JSONを機械的に検査する。構造（必須項目・型・v: 1・アイコンの実在・ID の重複・エッジの接続先）とレイアウト（16px グリッド・枠の最小サイズ・ノードの間隔・文字の余白・ラベルの重なり・編集URLの長さ）を見る。" +
        "errors の各 message に「何が悪いか・どう直すか」が書いてあるので、それに従って図を直し、ok: true になるまで再度このツールを呼ぶこと。" +
        "ok: true になったら create_edit_url を呼ぶ（このツールは URL を返さない）。",
      inputSchema: validateDiagramInput,
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ diagram }) => {
      const report = reportOf(validate(diagram));
      return jsonResult({
        ...report,
        next_step: report.ok
          ? "create_edit_url に同じ diagram を渡して編集URLを作る"
          : "errors の message に従って diagram を直し、もう一度 validate_diagram を呼ぶ",
      });
    },
  );
}
