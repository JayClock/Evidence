import { createInterface } from 'node:readline';

// Use the real workspace MCP bridge. The test controls the native approval response.
const reply = (id, result) =>
  console.log(JSON.stringify({ jsonrpc: '2.0', id, result }));
let bridge;
for await (const line of createInterface({ input: process.stdin })) {
  const { id, method, params } = JSON.parse(line);
  if (id === undefined) continue;
  if (method === 'initialize') {
    reply(id, { protocolVersion: 1, agentCapabilities: {} });
  } else if (method === 'session/new') {
    const server = params.mcpServers.find(
      ({ name }) => name === 'evidence-mcp',
    );
    bridge = Object.fromEntries(
      server.env.map(({ name, value }) => [name, value]),
    );
    reply(id, { sessionId: 'review' });
  } else if (method === 'session/prompt') {
    const response = await fetch(bridge.EVIDENCE_MCP_HTTP_URL, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${bridge.EVIDENCE_MCP_BEARER_TOKEN}`,
        accept: 'application/json, text/event-stream',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id,
        method: 'tools/call',
        params: {
          name: 'upsert_dispute_playbacks',
          arguments: { disputes: [JSON.parse(process.argv[2])] },
        },
      }),
    });
    await response.body?.cancel();
    reply(id, { stopReason: 'end_turn' });
  } else reply(id, {});
}
