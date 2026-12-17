// MCP サーバー（ツール登録）。リクエストごとに作る（ステートレス）
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerCreateEditUrl } from './tools/create-edit-url';
import { registerGetExamples } from './tools/get-examples';
import { registerGetIconCatalog } from './tools/get-icon-catalog';
import { registerValidateDiagram } from './tools/validate-diagram';

export const SERVER_INFO = { name: 'arch-diagram', version: '0.1.0' } as const;

export const INSTRUCTIONS =
  'サービス構成図を作るための MCP サーバー。手順：get_icon_catalog でアイコンの id を確かめる → get_examples で作例と書き方を見る → 図JSONを作る → validate_diagram で検査し、errors に従って ok: true になるまで直す → create_edit_url で編集URLを作って利用者に渡す。';

/** @param origin 編集URLのオリジン（例: https://example.com） */
export function createMcpServer(origin: string): McpServer {
  const server = new McpServer(SERVER_INFO, { instructions: INSTRUCTIONS });
  registerGetIconCatalog(server);
  registerGetExamples(server);
  registerValidateDiagram(server);
  registerCreateEditUrl(server, origin);
  return server;
}
