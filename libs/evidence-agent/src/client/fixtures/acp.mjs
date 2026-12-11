import { Readable, Writable } from 'node:stream';
import { agent, ndJsonStream, RequestError } from '@agentclientprotocol/sdk';

if (process.argv.includes('--hang'))
  await new Promise((resolve) => process.stdin.once('end', resolve));
else {
  let model = 'fast';
  let reasoning = false;
  const supportsSystemPrompt = process.argv.includes('--system-prompt');
  const validSystemPrompt = (prompt) =>
    supportsSystemPrompt
      ? prompt?.mode === 'append' &&
        prompt.content?.[0]?.text === 'negotiated instructions'
      : prompt === undefined;
  const configOptions = () => [
    {
      id: 'model',
      name: 'Model',
      category: 'model',
      type: 'select',
      currentValue: model,
      _meta: { private: true },
      options: [
        {
          group: 'provider',
          name: 'Provider',
          _meta: { private: true },
          options: [
            { value: 'fast', name: 'Fast', _meta: { private: true } },
            { value: 'smart', name: 'Smart' },
          ],
        },
      ],
    },
    {
      id: 'reasoning',
      name: 'Reasoning',
      category: 'thought_level',
      type: 'boolean',
      currentValue: reasoning,
    },
  ];
  const notifyConfig = (client, sessionId) =>
    client.notify('session/update', {
      sessionId,
      update: {
        sessionUpdate: 'config_option_update',
        configOptions: configOptions(),
      },
    });
  const app = agent()
    .onRequest('initialize', () => ({
      protocolVersion: 1,
      agentCapabilities: {
        loadSession: true,
        ...(supportsSystemPrompt && {
          sessionCapabilities: { systemPrompt: {} },
        }),
      },
    }))
    .onRequest('session/new', ({ params }) => {
      if (
        !validSystemPrompt(params.systemPrompt) ||
        params.mcpServers[0]?.name !== 'test-mcp'
      )
        throw new Error('Invalid setup');
      return { sessionId: 'fixture', configOptions: configOptions() };
    })
    .onRequest('session/load', async ({ params, client }) => {
      if (params.sessionId === 'missing')
        throw RequestError.sessionNotFound(params.sessionId);
      if (params.sessionId === 'unmaterialized')
        throw RequestError.internalError({ details: 'no rollout found' });
      if (params.sessionId === 'requires-auth')
        throw RequestError.authRequired();
      if (
        !validSystemPrompt(params.systemPrompt) ||
        !['loaded', 'notified'].includes(params.sessionId)
      )
        throw new Error('Invalid resume');
      model = 'smart';
      if (params.sessionId === 'notified') {
        await notifyConfig(client, params.sessionId);
        return {};
      }
      return { configOptions: configOptions() };
    })
    .onRequest('session/set_config_option', ({ params, client }) => {
      if (params.configId === 'model' && typeof params.value === 'string') {
        model = params.value;
      } else if (
        params.configId === 'reasoning' &&
        params.type === 'boolean' &&
        typeof params.value === 'boolean'
      ) {
        reasoning = params.value;
        setTimeout(() => {
          model = 'fast';
          void notifyConfig(client, params.sessionId);
        }, 50);
      } else {
        throw new Error('Invalid config');
      }
      return { configOptions: configOptions() };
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
