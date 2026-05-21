import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createServer } from './server.js';

async function main() {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('金蝶Cosmic MCP Server 已启动 (stdio transport)');
}

main().catch((error) => {
  console.error('Server启动失败:', error);
  process.exit(1);
});
