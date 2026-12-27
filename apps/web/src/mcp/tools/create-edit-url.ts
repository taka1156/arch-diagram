import {
  MAX_EDIT_URL_LENGTH,
  editHash,
  normalizeFile,
  validate,
} from "@arch-diagram/diagram-core";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { errorResult, jsonResult } from "../errors";
import { createEditUrlInput } from "../schemas";
import { reportOf } from "./validate-diagram";

/** 編集URLを組み立てる（オリジンを知っているのは外側なので、ここで組む） */
export const buildEditUrl = (origin: string, hash: string): string =>
  `${origin}/${hash}`;

export function registerCreateEditUrl(server: McpServer, origin: string): void {
  server.registerTool(
    "create_edit_url",
    {
      title: "編集URLの作成",
      description:
        "validate_diagram に合格した図JSONから、ブラウザのエディターで開いて編集・書き出しできる URL を作る。サーバー側でも再検査し、不合格なら URL を返さずに errors を返す（そのときは直して validate_diagram からやり直す）。" +
        "図はURLのハッシュ（#d=...）に圧縮して入れるので、サーバーには保存されない。返った url はそのまま利用者に渡すこと。",
      inputSchema: createEditUrlInput,
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ diagram }) => {
      const r = validate(diagram);
      if (!r.ok || !r.usable) {
        return jsonResult(
          {
            ...reportOf(r),
            next_step:
              "図が検査に合格していないため URL を作れません。errors に従って直し、validate_diagram で ok: true を確認してから再度呼んでください",
          },
          true,
        );
      }
      const url = buildEditUrl(origin, editHash(normalizeFile(r.usable)));
      if (url.length > MAX_EDIT_URL_LENGTH) {
        return errorResult(
          "EDIT_URL_TOO_LONG",
          `編集URLが長すぎます（${url.length} 文字、上限 ${MAX_EDIT_URL_LENGTH} 文字）。ノード・ラベルを減らすか図を分けてください。`,
        );
      }
      return jsonResult({ ok: true, url, length: url.length });
    },
  );
}
