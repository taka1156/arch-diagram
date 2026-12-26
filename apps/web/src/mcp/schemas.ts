// MCP ツールの入力の形（zod）。図そのものの検査は core の validate に任せる
import { z } from "zod";

/** 図JSON。中身は core の validate で検査するので、ここではオブジェクトであることだけを見る */
export const diagramInput = z
  .looseObject({})
  .describe(
    '図JSON（オブジェクト）。形は { "v": 1, "doc": { "nodes": [...], "edges": [...] } }。get_examples の diagram と同じ形',
  );

export const getIconCatalogInput = {
  query: z
    .string()
    .optional()
    .describe(
      'ID・名前・カテゴリ・キーワードの部分一致（例: "database", "queue", "react"）。指定すると Octicons 全件からも探す',
    ),
  category: z
    .string()
    .optional()
    .describe('カテゴリ名で絞り込む（例: "AI", "GitHub", "汎用"）'),
  family: z
    .enum(["cloudflare", "octicons", "simple-icons", "generic"])
    .optional()
    .describe("系統で絞り込む"),
  include_all_octicons: z
    .boolean()
    .optional()
    .describe("GitHub Octicons の全件（約400件）も含める。既定は false"),
};

export const getExamplesInput = {
  id: z.string().optional().describe("作例のID。省略すると全作例を返す"),
};

export const validateDiagramInput = { diagram: diagramInput };
export const createEditUrlInput = { diagram: diagramInput };
