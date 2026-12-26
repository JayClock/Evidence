import type { AgentTurnFocus } from '@evidence/desktop-contracts/agentIpc';
import type { ThreadMessageLike } from '@evidence/desktop-ui-chat';
import { expect, it } from 'vitest';
import { getGuidedProposal, guidedConfirmationText } from './guidedProposal';

const revision = 7;
const scope = '采购订单';
const changes = ['增加验收凭证', '按批次记录签收\n保留原经办人'];
const impact = '只调整收货步骤\n对账规则沿用现状。';
const fence = '```evidence-guidance';
const json = JSON.stringify({ changes, impact });
const block = `${fence}\n${json}\n\`\`\``;
const discuss: AgentTurnFocus = { kind: 'canvas', guidedModeling: 'discuss' };

function history(
  content: ThreadMessageLike['content'],
  status: ThreadMessageLike['status'] = { type: 'complete', reason: 'stop' },
  focus: AgentTurnFocus = discuss,
) {
  const messages: ThreadMessageLike[] = [
    {
      id: 'turn:user',
      role: 'user',
      content: '需要在收货时校验凭证。',
      metadata: { custom: { composerScope: scope, revision } },
    },
    { id: 'turn', role: 'assistant', content, status },
  ];
  return {
    messages,
    focusByMessageId: new Map([['turn:user', focus]]),
    running: false,
  };
}

it('extracts the last successful discussion for the exact revision and composer scope', () => {
  const agent = history([
    { type: 'text', text: '可以按批次验收。' },
    { type: 'text', text: block.slice(0, 9) },
    { type: 'text', text: block.slice(9) + '\n\n' },
  ]);
  const proposal = getGuidedProposal(agent, revision, scope);
  expect(proposal).toEqual({ messageId: 'turn', changes, impact });
  expect(guidedConfirmationText(proposal!)).toBe(
    '确认并更新：\n增加验收凭证\n按批次记录签收\n保留原经办人\n影响范围：只调整收货步骤\n对账规则沿用现状。',
  );
  expect(getGuidedProposal(agent, revision + 1, scope)).toBeUndefined();
  expect(getGuidedProposal(agent, revision, '其他对象')).toBeUndefined();
  expect(getGuidedProposal(agent, revision)).toBeUndefined();
  expect(
    getGuidedProposal({ ...agent, running: true }, revision, scope),
  ).toBeUndefined();
  agent.messages.push({ role: 'user', id: 'new:user', content: '补充' });
  expect(getGuidedProposal(agent, revision, scope)).toBeUndefined();
});

it.each([
  { type: 'running' },
  { type: 'incomplete', reason: 'cancelled' },
  { type: 'incomplete', reason: 'error', error: '连接失败' },
] as const)('does not confirm a $type discussion outcome', (status) => {
  expect(
    getGuidedProposal(history(block, status), revision, scope),
  ).toBeUndefined();
});

it.each(['write', 'handover'] as const)(
  'allows an unchanged %s turn to report protected changes',
  (guidedModeling) => {
    const agent = history(block, undefined, { kind: 'canvas', guidedModeling });
    expect(getGuidedProposal(agent, revision, scope)?.impact).toBe(impact);
    expect(getGuidedProposal(agent, revision + 1, scope)).toBeUndefined();
  },
);

it.each(['start'] as const)(
  'does not offer a proposal for a %s reply',
  (guidedModeling) => {
    expect(
      getGuidedProposal(
        history(block, undefined, { kind: 'canvas', guidedModeling }),
        revision,
        scope,
      ),
    ).toBeUndefined();
  },
);

it.each([
  ['duplicate fences', `${block}\n${block}`],
  [
    'impact delimiter inside a change',
    block.replace(
      json,
      JSON.stringify({ changes: ['核对账单\n影响范围：改价'], impact }),
    ),
  ],
  ['prose after the fence', `${block}\n仍需核实。`],
  ['inline marker', `建议${block}`],
  ['open fence', `${fence}\n${json}`],
  ['malformed JSON', `${fence}\n{\n\`\`\``],
  [
    'additional fields',
    block.replace(json, JSON.stringify({ changes, impact, extra: true })),
  ],
  ['no changes', block.replace(json, JSON.stringify({ changes: [], impact }))],
  [
    'blank change',
    block.replace(json, JSON.stringify({ changes: ['  '], impact })),
  ],
  [
    'too many changes',
    block.replace(
      json,
      JSON.stringify({ changes: Array(9).fill('新增凭证'), impact }),
    ),
  ],
  [
    'oversized change',
    block.replace(
      json,
      JSON.stringify({ changes: ['凭'.repeat(301)], impact }),
    ),
  ],
  [
    'blank impact',
    block.replace(json, JSON.stringify({ changes, impact: '\t' })),
  ],
  [
    'oversized impact',
    block.replace(json, JSON.stringify({ changes, impact: '凭'.repeat(601) })),
  ],
])('rejects %s', (_label, content) => {
  expect(getGuidedProposal(history(content), revision, scope)).toBeUndefined();
});
