import { createEvidenceMcpServer } from './server/mcpServer.js';
import { createMcpRequestClient } from './server/requestClient.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
export async function runWorkspaceStdio(
  handle: Parameters<typeof createMcpRequestClient>[0],
) {
  const server = createEvidenceMcpServer({
    appClient: createMcpRequestClient(handle, true),
  });
  const transport = new StdioServerTransport();
  let finish = () => undefined as void;
  const stopped = new Promise<void>((resolve) => {
    finish = resolve;
  });
  process.stdin.once('end', finish);
  server.server.onclose = finish;
  try {
    await server.connect(transport);
    await stopped;
  } finally {
    process.stdin.off('end', finish);
    await server.close();
  }
}
