#!/usr/bin/env node
import { createInterface } from 'node:readline';
const send = (data) => console.log(JSON.stringify({ jsonrpc: '2.0', ...data }));
for await (const line of createInterface({ input: process.stdin })) {
  const { id, method, params } = JSON.parse(line);
  if (id === undefined) continue;
  if (method === 'initialize')
    send({ id, result: { protocolVersion: 1, agentCapabilities: {} } });
  else if (method === 'session/new')
    send({ id, result: { sessionId: 'offline' } });
  else if (method === 'session/prompt') {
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
    send({ id, result: { stopReason: 'end_turn' } });
  } else send({ id, error: { code: -32601, message: 'unknown' } });
}
