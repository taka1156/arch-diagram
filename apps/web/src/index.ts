// Hono のルーティング。/mcp 以外（エディター・アイコン）は wrangler の assets が配る
import { StreamableHTTPTransport } from "@hono/mcp";
import { Hono } from "hono";
import { createMcpServer } from "./mcp/server";

export interface Env {
  ASSETS?: Fetcher;
}

const app = new Hono<{ Bindings: Env }>();

app.get("/healthz", (c) => c.json({ ok: true }));

// ステートレスな Streamable HTTP。セッションを持たず、リクエストごとにサーバーとトランスポートを作る
app.all("/mcp", async (c) => {
  const origin = new URL(c.req.url).origin;
  const server = createMcpServer(origin);
  const transport = new StreamableHTTPTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  return transport.handleRequest(c);
});

export default app;
