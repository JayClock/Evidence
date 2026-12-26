import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { text } from 'node:stream/consumers';
import { setTimeout as delay } from 'node:timers/promises';

const config = {
  providerId: 'evidence-fixture',
  modelId: 'local',
  apiKey: 'fixture-key',
};

const contentText = (content) =>
  typeof content === 'string'
    ? content
    : (content ?? []).map((part) => part.text ?? '').join('');

export async function startPiModel(agentDir, respond) {
  const onRequest = async (req, res) => {
    if (req.method !== 'POST' || req.url !== '/v1/chat/completions') {
      res.writeHead(404).end();
      return;
    }
    const { messages, tools = [] } = JSON.parse(await text(req));
    // Pi sends the conversation; only results after the current user message
    // determine the fixture's next tool or reply.
    const userIndex = messages.findLastIndex(({ role }) => role === 'user');
    const toolResults = messages
      .slice(userIndex + 1)
      .filter(({ role }) => role === 'tool')
      .map(({ content }) => contentText(content));
    const reply = await respond({
      prompt: contentText(messages[userIndex]?.content),
      toolResults,
      tools: tools.map(({ function: { name } }) => name),
    });
    if (reply.error) {
      res.writeHead(400, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: { message: reply.error } }));
      return;
    }
    const event = (delta, finish_reason = null) =>
      res.write(
        `data: ${JSON.stringify({
          id: 'fixture-completion',
          object: 'chat.completion.chunk',
          model: config.modelId,
          choices: [{ index: 0, delta, finish_reason }],
        })}\n\n`,
      );
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    event({ role: 'assistant' });
    if (reply.tool) {
      event({
        tool_calls: [
          {
            index: 0,
            id: `fixture_tool_${userIndex}_${toolResults.length}`,
            type: 'function',
            function: {
              name: reply.tool.name,
              arguments: JSON.stringify(reply.tool.arguments),
            },
          },
        ],
      });
    } else {
      const chunks = Array.isArray(reply.text) ? reply.text : [reply.text];
      for (let i = 0; i < chunks.length; i++) {
        if (i > 0) await delay(80);
        if (res.destroyed) return;
        event({ content: chunks[i] });
      }
    }
    if (reply.hold) return; // The client aborts this unfinished stream.
    event({}, reply.tool ? 'tool_calls' : 'stop');
    res.end('data: [DONE]\n\n');
  };
  const server = createServer((req, res) => {
    void onRequest(req, res).catch((error) => {
      if (res.destroyed) return;
      if (res.headersSent) res.destroy();
      else {
        res.writeHead(400, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: { message: String(error) } }));
      }
    });
  });
  await once(server.listen(0, '127.0.0.1'), 'listening');
  const close = async () => {
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  };
  try {
    await mkdir(agentDir, { recursive: true });
    await writeFile(
      path.join(agentDir, 'models.json'),
      JSON.stringify({
        providers: {
          [config.providerId]: {
            name: 'Local test model',
            api: 'openai-completions',
            baseUrl: `http://127.0.0.1:${server.address().port}/v1`,
            models: [{ id: config.modelId }],
          },
        },
      }),
    );
    return {
      config: { agentDir, ...config },
      env: {
        EVIDENCE_PI_AGENT_DIR: agentDir,
        EVIDENCE_PI_HARNESS_CONFIG: JSON.stringify(config),
        EVIDENCE_OTEL_ENDPOINT: undefined,
        LANGFUSE_PUBLIC_KEY: undefined,
        LANGFUSE_SECRET_KEY: undefined,
      },
      close,
    };
  } catch (error) {
    await close();
    throw error;
  }
}
