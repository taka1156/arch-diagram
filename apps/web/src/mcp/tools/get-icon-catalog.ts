import {
  OCTICONS_ALL_CATEGORY,
  categories,
  searchCatalog,
} from "@arch-diagram/diagram-core";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { jsonResult } from "../errors";
import { getIconCatalogInput } from "../schemas";

export function registerGetIconCatalog(server: McpServer): void {
  server.registerTool(
    "get_icon_catalog",
    {
      title: "アイコンカタログ",
      description:
        '構成図で使えるアイコンの一覧を返す。icon ノードの "icon" には、ここで返る id 以外を使わないこと（存在しない id は validate_diagram で ICON_UNKNOWN になる）。' +
        "系統：cloudflare（Cloudflare 製品）、octicons（GitHub。gh-* と oct-*）、simple-icons（si-*。フレームワーク・言語・AI のロゴ）、generic（g-*。ユーザー・ブラウザ・サーバー・DB など汎用）。" +
        `引数なしでは「${OCTICONS_ALL_CATEGORY}」以外を返す。目的のものが無ければ query で探す。license に注意（note がある項目は利用者が明示的に求めたときだけ使う）。`,
      inputSchema: getIconCatalogInput,
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      const icons = searchCatalog({
        ...(args.query !== undefined ? { query: args.query } : null),
        ...(args.category !== undefined ? { category: args.category } : null),
        ...(args.family !== undefined ? { family: args.family } : null),
        ...(args.include_all_octicons !== undefined
          ? { includeAllOcticons: args.include_all_octicons }
          : null),
      });
      return jsonResult({
        total: icons.length,
        usage:
          'icon ノードの "icon" に id を入れる。label は省略可（id の label をそのまま使ってもよい）',
        categories: categories(),
        icons,
      });
    },
  );
}
