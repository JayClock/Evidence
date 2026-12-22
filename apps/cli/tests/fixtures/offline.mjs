#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
const send = (data) => console.log(JSON.stringify({ jsonrpc: '2.0', ...data }));
let bridge;
async function rename(name) {
  const response = await fetch(bridge.EVIDENCE_MCP_HTTP_URL, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${bridge.EVIDENCE_MCP_BEARER_TOKEN}`,
      accept: 'application/json, text/event-stream',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: name,
      method: 'tools/call',
      params: { name: 'update_model_manifest', arguments: { name } },
    }),
    signal: AbortSignal.timeout(5000),
  });
  const { error, result } = await response.json();
  if (error || result.isError) throw Error('Model write failed');
  const model = JSON.parse(
    await readFile('.evidence/model/model.json', 'utf8'),
  );
  if (model.name !== name) throw Error('Model write was not persisted');
}
for await (const line of createInterface({ input: process.stdin })) {
  const { id, method, params } = JSON.parse(line);
  if (id === undefined) continue;
  if (method === 'initialize')
    send({ id, result: { protocolVersion: 1, agentCapabilities: {} } });
  else if (method === 'session/new') {
    const server = params.mcpServers.find((s) => s.name === 'evidence-mcp');
    bridge = Object.fromEntries(
      server.env.map(({ name, value }) => [name, value]),
    );
    send({ id, result: { sessionId: 'offline' } });
  } else if (method === 'session/prompt') {
    if (
      params.prompt.some((part) => part.text?.includes('fail after rename'))
    ) {
      await rename('First');
      send({ id, error: { code: -32603, message: 'interrupted' } });
      continue;
    }
    if (params.prompt.some((part) => part.text?.includes('provider cancels'))) {
      send({ id, result: { stopReason: 'cancelled' } });
      continue;
    }
    if (params.prompt.some((part) => part.text?.includes('rename twice'))) {
      await rename('First');
      await rename('Second');
    }
    send({
      method: 'session/update',
      params: {
        sessionId: params.sessionId,
        update: {
          sessionUpdate: 'agent_message_chunk',
          content: { type: 'text', text: '本机离线测试' },
        },
      },
    });
    if (
      !params.prompt.some((part) =>
        part.text?.includes('wait for cancellation'),
      )
    )
      send({ id, result: { stopReason: 'end_turn' } });
  } else send({ id, error: { code: -32601, message: 'unknown' } });
}
