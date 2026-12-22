import { request } from 'node:http';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { expect, it, vi } from 'vitest';
import { createMcpBearerToken, startEvidenceMcpHttp } from './loopbackHttp.js';

const adapter = (endpoint: string, token: string) =>
  new StdioClientTransport({
    command: process.execPath,
    args: [
      '--input-type=module',
      '-e',
      `import { runEvidenceMcpStdio } from ${JSON.stringify(new URL('../cli.ts', import.meta.url).href)};
        await runEvidenceMcpStdio({ endpoint: process.env.TEST_MCP_URL, token: process.env.TEST_MCP_TOKEN });`,
    ],
    env: { TEST_MCP_URL: endpoint, TEST_MCP_TOKEN: token },
    stderr: 'pipe',
  });

it('forwards the SDK handshake and tools through the stdio adapter', async () => {
  const handler = vi.fn(async () => ({
    isRunning: true,
    activeProject: null,
    selection: null,
    sensorsSummary: null,
    mcp: { connections: 1, calls: 1 },
  }));
  const server = await startEvidenceMcpHttp({ handleRequest: handler });
  const client = new Client({ name: 'stdio-test', version: '1.0.0' });
  try {
    await client.connect(adapter(server.endpoint, server.token));
    expect(
      (await client.listTools()).tools.some(
        ({ name }) => name === 'get_app_state',
      ),
    ).toBe(true);
    expect((await client.callTool({ name: 'get_app_state' })).content).toEqual([
      { type: 'text', text: expect.stringContaining('isRunning') },
    ]);
    expect(handler).toHaveBeenCalledExactlyOnceWith(
      { method: 'get_app_state' },
      {},
    );
  } finally {
    await client.close();
    await server.close();
  }
});

it('forwards SDK cancellation over stdio only to the matching session and request', async () => {
  const token = createMcpBearerToken();
  const other = createMcpBearerToken();
  const entered = Promise.withResolvers<AbortSignal>();
  const finish = Promise.withResolvers<void>();
  const server = await startEvidenceMcpHttp({
    ownsSessionToken: (value) => value === token || value === other,
    async handleRequest(_, _context, signal) {
      entered.resolve(signal!);
      await finish.promise;
      return {
        isRunning: true,
        activeProject: null,
        selection: null,
        sensorsSummary: null,
        mcp: { connections: 1, calls: 1 },
      };
    },
  });
  const client = new Client({ name: 'stdio-cancel', version: '1.0.0' });
  const controller = new AbortController();
  try {
    await client.connect(adapter(server.endpoint, token));
    const call = client.callTool({ name: 'get_app_state' }, undefined, {
      signal: controller.signal,
    });
    const signal = await entered.promise;
    const response = await fetch(server.endpoint, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${other}`,
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        method: 'notifications/cancelled',
        params: { requestId: 1 },
      }),
    });
    expect(response.status).toBe(202);
    expect(signal.aborted).toBe(false);
    controller.abort();
    await expect(call).rejects.toThrow();
    await vi.waitFor(() => expect(signal.aborted).toBe(true));
  } finally {
    finish.resolve();
    await client.close();
    await server.close();
  }
});

it('binds to loopback and rejects missing credentials, foreign origins, and mismatched hosts', async () => {
  const handler = vi.fn();
  const server = await startEvidenceMcpHttp({ handleRequest: handler });
  const { endpoint, token } = server;
  try {
    expect(new URL(endpoint).hostname).toBe('127.0.0.1');
    expect(Buffer.from(token, 'base64url')).toHaveLength(32);
    expect((await fetch(endpoint, { method: 'POST' })).status).toBe(401);
    const authorization = `Bearer ${token}`;
    expect(
      (
        await fetch(endpoint, {
          method: 'POST',
          headers: { authorization, origin: 'https://example.test' },
        })
      ).status,
    ).toBe(403);
    const status = await new Promise<number | undefined>((resolve, reject) => {
      const req = request(
        endpoint,
        { method: 'POST', headers: { authorization, host: 'example.test' } },
        (res) => {
          res.resume();
          resolve(res.statusCode);
        },
      );
      req.once('error', reject);
      req.end();
    });
    expect(status).toBe(403);
    expect(handler).not.toHaveBeenCalled();
  } finally {
    await server.close();
  }
});
