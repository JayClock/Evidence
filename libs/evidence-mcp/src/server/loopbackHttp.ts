import { AsyncLocalStorage } from 'node:async_hooks';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import {
  CancelledNotificationSchema,
  isJSONRPCNotification,
  isJSONRPCRequest,
  type RequestId,
} from '@modelcontextprotocol/sdk/types.js';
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
  recovery = false,
}: {
  recovery?: boolean;
  handleRequest: (
    request: EvidenceMcpAppRequest,
    context: McpBridgeContext,
    signal?: AbortSignal,
  ) => Promise<EvidenceMcpAppResult>;
  ownsSessionToken?: (token: string) => boolean;
  onConnectionChange?: (connections: number) => void;
}) {
  const token = createMcpBearerToken();
  const tokenBytes = Buffer.from(token);
  // A cancellation arrives on another POST. Each POST has its own SDK server,
  // and a JSON-RPC batch can contain more than one independently cancellable call.
  const calls = new Map<string, AbortController>();
  const currentCall = new AsyncLocalStorage<AbortSignal>();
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
      appClient: createMcpRequestClient(
        global && !recovery
          ? (request) => handleRequest(request, context)
          : (request, signal) =>
              handleRequest(request, context, currentCall.getStore() ?? signal),
        recovery,
      ),
    });
    const owned = new Set<string>();
    const globalCalls = new Set<AbortController>();
    const close = () => {
      for (const controller of globalCalls) controller.abort();
      globalCalls.clear();
      for (const key of owned) {
        calls.get(key)?.abort();
        calls.delete(key);
      }
      owned.clear();
      void mcp.close().catch(() => undefined);
    };
    res.once('close', close);
    void (async () => {
      try {
        await mcp.connect(transport);
        if (!global || recovery) {
          const dispatch = transport.onmessage!;
          const keyFor = (id: RequestId) => `${bearer}:${typeof id}:${id}`;
          transport.onmessage = (message, extra) => {
            if (isJSONRPCRequest(message) && message.method === 'tools/call') {
              const key = keyFor(message.id);
              if (!global && calls.has(key))
                throw Error('Duplicate active MCP request ID');
              const controller = new AbortController();
              if (global) globalCalls.add(controller);
              else {
                calls.set(key, controller);
                owned.add(key);
              }
              currentCall.run(controller.signal, dispatch, message, extra);
              return;
            }
            if (
              !global &&
              isJSONRPCNotification(message) &&
              message.method === 'notifications/cancelled'
            ) {
              const cancelled = CancelledNotificationSchema.safeParse(message);
              const id = cancelled.data?.params.requestId;
              if (id !== undefined) calls.get(keyFor(id))?.abort();
              return;
            }
            dispatch(message, extra);
          };
        }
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
