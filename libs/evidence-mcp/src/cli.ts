import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { isJSONRPCRequest } from '@modelcontextprotocol/sdk/types.js';

export const MCP_HTTP_URL_ENV = 'EVIDENCE_MCP_HTTP_URL';
export const MCP_BEARER_TOKEN_ENV = 'EVIDENCE_MCP_BEARER_TOKEN';

/** Forward standard JSON-RPC between a stdio-only MCP client and the desktop endpoint. */
export async function runEvidenceMcpStdio({
  endpoint,
  token,
}: {
  endpoint: string;
  token: string;
}) {
  const url = new URL(endpoint);
  if (
    url.protocol !== 'http:' ||
    url.hostname !== '127.0.0.1' ||
    !url.port ||
    url.username ||
    url.password ||
    url.pathname !== '/mcp' ||
    url.search ||
    url.hash
  )
    throw new Error('Expected an Evidence MCP loopback URL.');
  const remote = new StreamableHTTPClientTransport(url, {
    requestInit: {
      headers: { Authorization: `Bearer ${token}` },
      redirect: 'error',
    },
  });
  const local = new StdioServerTransport();
  let stop: () => void = () => undefined;
  const stopped = new Promise<void>((resolve) => {
    stop = resolve;
  });
  process.stdin.once('end', stop);
  local.onerror = stop;
  local.onclose = stop;
  remote.onclose = stop;
  remote.onmessage = (message) => void local.send(message).catch(stop);
  local.onmessage = (message) => {
    void remote.send(message).catch(() => {
      if (isJSONRPCRequest(message)) {
        void local
          .send({
            jsonrpc: '2.0',
            id: message.id,
            error: {
              code: -32603,
              message: 'Evidence desktop MCP request failed.',
            },
          })
          .catch(stop);
      }
    });
  };
  try {
    await remote.start();
    await local.start();
    await stopped;
  } finally {
    process.stdin.off('end', stop);
    await Promise.all([local.close(), remote.close()]);
  }
}
