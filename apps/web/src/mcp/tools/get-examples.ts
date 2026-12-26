import { EXAMPLES, getExample } from "@arch-diagram/diagram-core";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { errorResult, jsonResult } from "../errors";
import { FORMAT_GUIDE } from "../guide";
import { getExamplesInput } from "../schemas";

export function registerGetExamples(server: McpServer): void {
  server.registerTool(
    "get_examples",
    {
      title: "作例",
      description:
        "座標つきの構成図の作例（図JSON）と、図JSONの書き方（format）を返す。図を作る前に一度呼び、形・座標の間隔・枠の使い方をまねること。作例はすべて validate_diagram に合格する。",
      inputSchema: getExamplesInput,
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      if (args.id !== undefined) {
        const ex = getExample(args.id);
        if (!ex) {
          return errorResult(
            "EXAMPLE_NOT_FOUND",
            `作例 "${args.id}" はありません。使えるID: ${EXAMPLES.map((x) => x.id).join(", ")}（id を省略すると全件）。`,
          );
        }
        return jsonResult({ format: FORMAT_GUIDE, examples: [ex] });
      }
      return jsonResult({ format: FORMAT_GUIDE, examples: EXAMPLES });
    },
  );
}
