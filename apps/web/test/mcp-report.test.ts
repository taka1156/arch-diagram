import type { Issue, IssueKind } from "@arch-diagram/diagram-core";
// MCP アダプターの変換ロジック：core の検証結果・エラー → ツール結果
import { assert, describe, expect, it } from "vite-plus/test";
import { errorResult, jsonResult, toToolIssue } from "../src/mcp/errors";
import { buildEditUrl } from "../src/mcp/tools/create-edit-url";
import {
  MAX_REPORTED_ISSUES,
  reportOf,
} from "../src/mcp/tools/validate-diagram";

const iss = (kind: IssueKind, path: string): Issue => ({
  code: kind === "structure" ? "FIELD_INVALID" : "OFF_GRID",
  kind,
  path,
  message: "m",
});
const result = (issues: Array<Issue>) => ({
  ok: issues.length === 0,
  issues,
  usable: null,
});

describe("MCP: エラーの変換", () => {
  const table: Array<[string, Partial<Issue>, Record<string, unknown>]> = [
    ["対象IDなし", {}, {}],
    ["ノードID", { nodeId: "n" }, { node_id: "n" }],
    ["エッジID", { edgeId: "e" }, { edge_id: "e" }],
    ["両方", { nodeId: "n", edgeId: "e" }, { node_id: "n", edge_id: "e" }],
  ];
  it.each(table)(
    "toToolIssue：%s はキーを snake_case にし、無い ID は持たない",
    (_, target, ids) => {
      expect(
        toToolIssue({ ...iss("layout", "doc.nodes[0].x"), ...target }),
      ).toEqual({
        code: "OFF_GRID",
        kind: "layout",
        path: "doc.nodes[0].x",
        ...ids,
        message: "m",
      });
    },
  );
  it("jsonResult：本文は整形した JSON、isError は true のときだけ付ける", () => {
    expect(jsonResult({ a: 1 })).toEqual({
      content: [{ type: "text", text: '{\n  "a": 1\n}' }],
    });
    expect(jsonResult({ a: 1 }, true)).toMatchObject({ isError: true });
  });
  it("errorResult：1件の構造エラーとして返す", () => {
    const r = errorResult("X", "msg");
    expect(r.isError).toBe(true);
    const c = r.content[0];
    assert(c?.type === "text");
    expect(JSON.parse(c.text)).toEqual({
      ok: false,
      errors: [{ code: "X", kind: "structure", path: "$", message: "msg" }],
    });
  });
});

describe("MCP: 検証結果の報告", () => {
  it("問題なしなら ok: true・0 件", () => {
    expect(reportOf(result([]))).toEqual({
      ok: true,
      error_count: 0,
      errors: [],
    });
  });
  it("構造の問題を先に並べ、同じ種類の中は元の順を保つ", () => {
    const r = reportOf(
      result([
        iss("layout", "L1"),
        iss("structure", "S1"),
        iss("layout", "L2"),
        iss("structure", "S2"),
      ]),
    );
    expect(r.errors.map((e) => e.path)).toEqual(["S1", "S2", "L1", "L2"]);
    expect(r.ok).toBe(false);
  });
  it(`${MAX_REPORTED_ISSUES} 件ちょうどなら全部返し、truncated を付けない（境界値）`, () => {
    const r = reportOf(
      result(
        Array.from({ length: MAX_REPORTED_ISSUES }, (_, i) =>
          iss("layout", `${i}`),
        ),
      ),
    );
    expect(r.errors).toHaveLength(MAX_REPORTED_ISSUES);
    expect(r).not.toHaveProperty("truncated");
  });
  it(`${MAX_REPORTED_ISSUES + 1} 件以上なら先頭 ${MAX_REPORTED_ISSUES} 件と truncated、error_count は全件数`, () => {
    const r = reportOf(
      result(
        Array.from({ length: MAX_REPORTED_ISSUES + 1 }, (_, i) =>
          iss("layout", `${i}`),
        ),
      ),
    );
    expect(r.errors).toHaveLength(MAX_REPORTED_ISSUES);
    expect(r).toMatchObject({
      truncated: true,
      error_count: MAX_REPORTED_ISSUES + 1,
    });
  });
});

describe("MCP: 編集URL", () => {
  it("buildEditUrl はオリジン + / + ハッシュ", () => {
    expect(buildEditUrl("https://x.example", "#d=abc")).toBe(
      "https://x.example/#d=abc",
    );
  });
});
