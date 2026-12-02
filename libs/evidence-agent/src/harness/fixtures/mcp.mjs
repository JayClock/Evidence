import { appendFile } from 'node:fs/promises';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

const server = new McpServer({ name: 'mock-canvas', version: '1.0.0' });
server.registerTool(
  'update_canvas',
  { annotations: { readOnlyHint: false } },
  async () => {
    await appendFile(process.argv[2], 'committed\n');
    return { content: [{ type: 'text', text: 'canvas updated' }] };
  },
);
server.registerTool(
  'read_canvas',
  { annotations: { readOnlyHint: true } },
  async () => ({
    content: [{ type: 'text', text: 'canvas contents' }],
  }),
);
await server.connect(new StdioServerTransport());
