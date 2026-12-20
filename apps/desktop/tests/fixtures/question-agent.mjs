// Deterministic ACP peer for the installed app. Never opens a network connection.
import { createInterface } from 'node:readline';
import { appendFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
const send = (data) => console.log(JSON.stringify({ jsonrpc: '2.0', ...data }));
const sessionId = 'questions';
const chunk = (text) =>
  send({
    method: 'session/update',
    params: {
      sessionId,
      update: {
        sessionUpdate: 'agent_message_chunk',
        content: { type: 'text', text },
      },
    },
  });
for await (const line of createInterface({ input: process.stdin })) {
  const { id, method, params } = JSON.parse(line);
  if (id === undefined) continue;
  if (method === 'initialize')
    send({ id, result: { protocolVersion: 1, agentCapabilities: {} } });
  else if (method === 'session/new') send({ id, result: { sessionId } });
  else if (method === 'session/prompt') {
    const prompt = params.prompt.map((p) => p.text).join('');
    const hypothetical = prompt.endsWith('如果买 5 件，总价是多少？');
    await appendFile(
      process.argv[2],
      JSON.stringify({
        hypothetical,
        readOnly: prompt.includes('只读探问'),
        prior: prompt.includes('"previous"'),
      }) + '\n',
    );
    const result = {
      sequence: 1,
      storyId: 'direct-order',
      stepId: 'sign',
      fieldName: 'total_amount_minor',
      ...(!hypothetical && {
        followUps: [
          { topic: 'source', question: '单价来自哪张凭证？' },
          { topic: 'what_if', question: '如果买 5 件，总价是多少？' },
        ],
      }),
    };
    chunk(
      hypothetical
        ? '假设单价不变，5 件 × ¥15.00 = ¥75.00。'
        : '3 件 × ¥15.00 = ¥45.00。\n\n' +
            Array.from(
              { length: 24 },
              (_, i) => i + 1 + '. 核对数量、单价与金额单位。',
            ).join('\n'),
    );
    await delay(80);
    chunk('\n\n```evidence-');
    await delay(80);
    chunk('story\n' + JSON.stringify(result) + '\n```');
    send({ id, result: { stopReason: 'end_turn' } });
  } else send({ id, result: {} });
}
