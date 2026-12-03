import { Readable, Writable } from 'node:stream';
import { agent, ndJsonStream } from '@agentclientprotocol/sdk';

if (process.argv.includes('--hang'))
  await new Promise((resolve) => process.stdin.once('end', resolve));
else {
  const app = agent()
    .onRequest('initialize', () => ({
      protocolVersion: 1,
      agentCapabilities: { loadSession: true },
    }))
    .onRequest('session/new', ({ params }) => {
      if (params.systemPrompt || params.mcpServers[0]?.name !== 'test-mcp')
        throw new Error('Invalid setup');
      return { sessionId: 'fixture' };
    })
    .onRequest('session/load', ({ params }) => {
      if (params.systemPrompt || params.sessionId !== 'loaded')
        throw new Error('Invalid resume');
    })
    .onRequest(
      'session/prompt',
      async ({ params: { sessionId, prompt }, client }) => {
        if (prompt[0]?.text === 'close') process.exit(0);
        const toolCall = {
          toolCallId: 'test',
          name:
            prompt[0]?.text === 'unknown tool'
              ? 'not_a_canvas_tool'
              : 'update_canvas',
          title: 'Fixture write',
          kind: 'edit',
          rawInput: { example: true },
        };
        const { outcome } = await client.request('session/request_permission', {
          sessionId,
          toolCall,
          options: [{ optionId: 'yes', kind: 'allow_once', name: 'Allow' }],
        });
        for (const text of ['Fixture ', outcome.optionId ?? outcome.outcome]) {
          await client.notify('session/update', {
            sessionId,
            update: {
              sessionUpdate: 'agent_message_chunk',
              content: { type: 'text', text },
            },
          });
        }
        return { stopReason: 'end_turn' };
      },
    );
  const connection = app.connect(
    ndJsonStream(Writable.toWeb(process.stdout), Readable.toWeb(process.stdin)),
  );
  await connection.closed;
}
