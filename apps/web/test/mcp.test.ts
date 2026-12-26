import {
  EXAMPLES,
  decodeDiagram,
  editPayloadFromHash,
  searchCatalog,
} from "@arch-diagram/diagram-core";
// MCP アダプターの契約テスト：ツール一覧・入力スキーマ・結果とエラーの形。
// 判定の中身は core（packages/diagram-core/test）、報告の並べ方は mcp-report.test.ts で見る
import { describe, expect, it } from "vite-plus/test";
import app from "../src/index";

let seq = 0;
async function rpc(
  method: string,
  params: Record<string, unknown> = {},
  origin = "https://diagram.example",
) {
  const res = await app.request(`${origin}/mcp`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++seq, method, params }),
  });
  expect(res.status).toBe(200);
  const json: unknown = await res.json();
  if (typeof json !== "object" || json === null) {
    throw new Error("JSON-RPC の応答がオブジェクトではない");
  }
  const out: { result?: any; error?: any } = {
    result: "result" in json ? json.result : undefined,
    error: "error" in json ? json.error : undefined,
  };
  return out;
}
async function call(
  name: string,
  args: Record<string, unknown>,
  origin?: string,
) {
  const { result } = await rpc("tools/call", { name, arguments: args }, origin);
  return {
    isError: !!result.isError,
    body: JSON.parse(result.content[0].text),
  };
}

describe("MCP: 初期化とツール一覧", () => {
  it("initialize に応答し、instructions を返す", async () => {
    const { result } = await rpc("initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "test", version: "0" },
    });
    expect(result.serverInfo.name).toBe("arch-diagram");
    expect(result.instructions).toContain("validate_diagram");
  });
  it("4つのツールと入力スキーマ", async () => {
    const { result } = await rpc("tools/list");
    const tools = Object.fromEntries(result.tools.map((t: any) => [t.name, t]));
    expect(Object.keys(tools).sort()).toEqual([
      "create_edit_url",
      "get_examples",
      "get_icon_catalog",
      "validate_diagram",
    ]);
    expect(
      Object.keys(tools.get_icon_catalog.inputSchema.properties).sort(),
    ).toEqual(["category", "family", "include_all_octicons", "query"]);
    expect(tools.get_examples.inputSchema.properties).toHaveProperty("id");
    for (const n of ["validate_diagram", "create_edit_url"]) {
      expect(tools[n].inputSchema.required).toEqual(["diagram"]);
      expect(tools[n].inputSchema.properties.diagram.type).toBe("object");
    }
    for (const t of result.tools) {
      expect(t.annotations.readOnlyHint).toBe(true);
    }
  });
  it("GET /healthz", async () => {
    expect(await (await app.request("/healthz")).json()).toEqual({ ok: true });
  });
});

describe("MCP: get_icon_catalog / get_examples", () => {
  it("カタログは件数・使い方・カテゴリ・アイコンを返す", async () => {
    const { isError, body } = await call("get_icon_catalog", {});
    expect(isError).toBe(false);
    expect(Object.keys(body).sort()).toEqual([
      "categories",
      "icons",
      "total",
      "usage",
    ]);
    expect(body.total).toBe(body.icons.length);
  });
  // 引数（snake_case）が core の searchCatalog の条件（camelCase）にそのまま渡ること
  const args: Array<
    [Record<string, unknown>, Parameters<typeof searchCatalog>[0]]
  > = [
    [{}, {}],
    [{ query: "queue" }, { query: "queue" }],
    [{ category: "AI" }, { category: "AI" }],
    [{ family: "generic" }, { family: "generic" }],
    [{ include_all_octicons: true }, { includeAllOcticons: true }],
  ];
  it.each(args)(
    "get_icon_catalog %j は searchCatalog と同じ結果",
    async (a, q) => {
      const { body } = await call("get_icon_catalog", a);
      expect(body.icons.map((i: any) => i.id)).toEqual(
        searchCatalog(q).map((i) => i.id),
      );
    },
  );
  it("作例と書き方を返す。存在しない ID はエラー", async () => {
    const all = await call("get_examples", {});
    expect(all.body.examples).toHaveLength(EXAMPLES.length);
    expect(all.body.format.shape).toContain('"v": 1');
    const one = await call("get_examples", { id: "cloudflare-basic" });
    expect(one.body.examples[0].id).toBe("cloudflare-basic");
    const bad = await call("get_examples", { id: "nope" });
    expect(bad.isError).toBe(true);
    expect(bad.body.errors[0].code).toBe("EXAMPLE_NOT_FOUND");
  });
});

describe("MCP: validate_diagram / create_edit_url", () => {
  const good = EXAMPLES[0]!.diagram;
  const bad = {
    v: 1,
    doc: {
      nodes: [
        { id: "a", type: "icon", icon: "lambda", x: 0, y: 0 },
        { id: "b", type: "icon", icon: "r2", x: 8, y: 0 },
      ],
      edges: [{ id: "e", from: "a", to: "zz" }],
    },
  };

  it("合格なら ok: true で URL は付けない", async () => {
    const { isError, body } = await call("validate_diagram", { diagram: good });
    expect(isError).toBe(false);
    expect(body).toMatchObject({ ok: true, error_count: 0, errors: [] });
    expect(JSON.stringify(body)).not.toContain("http");
  });
  it("不合格でもツールのエラーにはせず、エラーコード・対象ID・文言を snake_case で返す", async () => {
    const { isError, body } = await call("validate_diagram", { diagram: bad });
    expect(isError).toBe(false);
    expect(body).toMatchObject({ ok: false, error_count: body.errors.length });
    expect(body.next_step).toContain("validate_diagram");
    expect(body.errors[0]).toEqual({
      code: "ICON_UNKNOWN",
      kind: "structure",
      path: "doc.nodes[0].icon",
      node_id: "a",
      message: expect.stringContaining("get_icon_catalog"),
    });
    expect(body.errors.find((e: any) => e.edge_id === "e")).toBeDefined();
  });
  it("diagram がオブジェクトでなければ入力エラー", async () => {
    const { result } = await rpc("tools/call", {
      name: "validate_diagram",
      arguments: { diagram: "x" },
    });
    expect(result.isError).toBe(true);
  });
  it("create_edit_url は合格した図の URL を返し、ハッシュから同じ図に戻せる", async () => {
    const { isError, body } = await call("create_edit_url", { diagram: good });
    expect(isError).toBe(false);
    const url = new URL(body.url);
    expect(url.origin).toBe("https://diagram.example");
    expect(url.pathname).toBe("/");
    expect(body.length).toBe(body.url.length);
    const decoded = decodeDiagram(editPayloadFromHash(url.hash)!);
    expect(decoded).toMatchObject({
      v: 1,
      doc: { nodes: good.doc.nodes.map((n) => ({ id: n.id })) },
    });
  });
  it("create_edit_url はオリジンを含めた URL が上限を超えたら EDIT_URL_TOO_LONG", async () => {
    // validate はオリジンを 100 文字と見込むので、それより長いオリジンで上限を超える図だけがここで止まる
    const host =
      Array.from({ length: 130 }, () => "a".repeat(60)).join(".") + ".example";
    const { isError, body } = await call(
      "create_edit_url",
      { diagram: good },
      `https://${host}`,
    );
    expect(isError).toBe(true);
    expect(body.errors).toEqual([
      {
        code: "EDIT_URL_TOO_LONG",
        kind: "structure",
        path: "$",
        message: expect.stringContaining("上限 8000"),
      },
    ]);
  });
  it("create_edit_url は不合格の図に URL を返さない", async () => {
    const { isError, body } = await call("create_edit_url", { diagram: bad });
    expect(isError).toBe(true);
    expect(body.ok).toBe(false);
    expect(body).not.toHaveProperty("url");
    expect(body.errors.length).toBeGreaterThan(0);
  });
});
