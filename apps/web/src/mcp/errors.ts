import type { Issue } from "@arch-diagram/diagram-core";
// core の検証結果・エラーを MCP のツール結果に変換する
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

/** AI に返すエラー1件（キーは snake_case で安定させる） */
export interface ToolIssue {
  code: string;
  kind: "structure" | "layout";
  path: string;
  node_id?: string;
  edge_id?: string;
  message: string;
}

export const toToolIssue = (i: Issue): ToolIssue => ({
  code: i.code,
  kind: i.kind,
  path: i.path,
  ...(i.nodeId !== undefined ? { node_id: i.nodeId } : null),
  ...(i.edgeId !== undefined ? { edge_id: i.edgeId } : null),
  message: i.message,
});

/** JSON を本文にしたツール結果 */
export const jsonResult = (
  value: unknown,
  isError = false,
): CallToolResult => ({
  content: [{ type: "text", text: JSON.stringify(value, null, 2) }],
  ...(isError ? { isError: true } : null),
});

/** 1件のエラー（ツールの使い方の誤りなど） */
export const errorResult = (code: string, message: string): CallToolResult =>
  jsonResult(
    { ok: false, errors: [{ code, kind: "structure", path: "$", message }] },
    true,
  );
