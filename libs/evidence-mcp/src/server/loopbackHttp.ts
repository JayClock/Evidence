import { randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type {
  EvidenceMcpAppRequest,
  EvidenceMcpAppResult,
  McpBridgeContext,
} from '../types.js';
import { createEvidenceMcpServer } from './mcpServer.js';
import { createMcpRequestClient } from './requestClient.js';

export const createMcpBearerToken = () => randomBytes(32).toString('base64url');

/** Stateless Streamable HTTP: the bearer is checked on every request, not only initialize. */
export async function startEvidenceMcpHttp({
  handleRequest,
  ownsSessionToken,
  onConnectionChange,
}: {
  handleRequest: (
    request: EvidenceMcpAppRequest,
    context: McpBridgeContext,
  ) => Promise<EvidenceMcpAppResult>;
  ownsSessionToken?: (token: string) => boolean;
  onConnectionChange?: (connections: number) => void;
}) {
  const token = createMcpBearerToken();
  const tokenBytes = Buffer.from(token);
  let active = 0;
  const server = createServer({ requestTimeout: 30_000 }, (req, res) => {
    const address = server.address();
    const host =
      address && typeof address !== 'string' ? `127.0.0.1:${address.port}` : '';
    // Browser clients are not supported. Reject Origin before parsing or dispatching MCP.
    if (req.headers.host !== host || req.headers.origin !== undefined) {
      res.writeHead(403).end();
      return;
    }
    if (req.url !== '/mcp') {
      res.writeHead(404).end();
      return;
    }
    const bearer = /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(
      req.headers.authorization ?? '',
    )?.[1];
    const global =
      bearer !== undefined && timingSafeEqual(Buffer.from(bearer), tokenBytes);
    if (!bearer || (!global && !ownsSessionToken?.(bearer))) {
      res.writeHead(401, { 'www-authenticate': 'Bearer' }).end();
      return;
    }
    // This server never initiates messages, so it does not hold an idle GET stream.
    if (req.method !== 'POST') {
      res.writeHead(405, { allow: 'POST' }).end();
      return;
    }
    const context = global ? {} : { sessionToken: bearer };
    ++active;
    onConnectionChange?.(active);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    const mcp = createEvidenceMcpServer({
      appClient: createMcpRequestClient((request) =>
        handleRequest(request, context),
      ),
    });
    const close = () => void mcp.close().catch(() => undefined);
    res.once('close', close);
    void (async () => {
      try {
        await mcp.connect(transport);
        await transport.handleRequest(req, res);
      } catch {
        if (!res.headersSent) res.writeHead(500);
        if (!res.writableEnded) res.end();
      } finally {
        res.off('close', close);
        close();
        --active;
        onConnectionChange?.(active);
      }
    })();
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.off('error', reject);
      resolve();
    });
  });
  const address = server.address();
  if (!address || typeof address === 'string')
    throw new Error('MCP loopback listener unavailable');
  return {
    endpoint: `http://127.0.0.1:${address.port}/mcp`,
    token,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
        server.closeAllConnections();
      }),
  };
}
