import { expect, it } from 'vitest';
import type { BusinessStoryProjection } from '@evidence/model-core';
import {
  renderJourneyActs,
  renderStoryMarkdown,
  renderStoryText,
} from './storyReporter.js';

const stories: BusinessStoryProjection[] = [
  {
    source: 'authored',
    prefixProgress: { compiledCount: 2, totalCount: 2 },
    gapSlots: [],
    flowId: 'payment',
    storyTitle: '采购结算',
    storySummary: '从合同到结算',
    businessGoal: '核对支付',
    scenes: [
      {
        storyId: 'payment',
        stepId: 'request',
        origin: 'local',
        localStepIndex: 1,
        stepIndex: 2,
        stepHash: 'internal-hash',
        timing: {
          rawIso: '2026-04-01T10:00:00Z',
          displayDate: '2026年4月1日 10:00 UTC',
        },
        activity: {
          actor: {
            roleId: 'seller',
            roleLabel: '卖方',
            parties: [{ partyId: 'company-a', partyLabel: '甲公司' }],
          },
          recipient: {
            roleId: 'buyer',
            roleLabel: '买方',
            parties: [{ partyId: 'company-b', partyLabel: '乙公司' }],
          },
          verb: '提交',
          actionPhrase: '提交《付款申请》',
          workObject: {
            entityId: '186b3e07-8be8-5cea-ad93-f899c416d066',
            entityLabel: '付款申请',
            entityKind: 'fulfillment_request',
            playedRoles: [{ roleId: 'invoice', roleLabel: '账单' }],
          },
        },
        narrative: {
          headline: '卖方提交《付款申请》',
          prose: '依据已签署的合同。\n\n提交给买方。',
          status: 'recorded',
        },
        prerequisites: [
          {
            previousStepIndex: 1,
            previousLocalIndex: 1,
            fromActorLabel: '卖方',
            workObjectLabel: '合同',
            businessSummary: '卖方签署《采购合同》',
          },
        ],
        documentCard: {
          title: '付款申请',
          statusLabel: '已提交',
          isBreach: false,
          systemFields: [
            {
              name: 'amount',
              label: '金额',
              value: '¥500.00',
              origin: 'derived',
              explanation: '按约定单价计算',
            },
          ],
          submittedFields: [
            {
              name: 'memo',
              origin: 'submitted',
              label: '备注',
              value: '<script>x</script> | [链接](https://example.com)',
            },
          ],
        },
        expectation: {
          assignedToRoleLabel: '买方',
          deadlineNotice: '于4月3日前',
          expectedWorkObject: '支付确认',
          isControlGap: true,
        },
      },
    ],
  },
];

it('renders a causal storyboard with real paragraphs and safely escaped model values', () => {
  const result = renderStoryMarkdown(stories);
  expect(result).toContain('卖方（甲公司） → 买方（乙公司）');
  expect(result).toContain('#### 付款申请（扮演：账单）');
  expect(result).toContain('#### 1. 卖方提交《付款申请》');
  expect(result).toContain('承接第 1 步**：卖方签署《采购合同》');
  expect(result).toContain('依据已签署的合同。\n\n提交给买方。');
  expect(result).toContain('金额：¥500\\.00（按约定单价计算）');
  expect(result).toContain('协同闭环待补');
  expect(result).toContain('于4月3日前');
  expect(result).toContain('&lt;script&gt;');
  expect(result).toContain('\\[链接\\]');
  expect(result).not.toMatch(/<script>|internal-hash|request\.payment|\| ---/u);
});

it('keeps the causal rails and commercial values in compact text, without adding color to plain output', () => {
  const plain = renderStoryText(stories, { compact: true, color: false });
  expect(plain).toContain('卖方（甲公司） → 买方（乙公司）');
  expect(plain).toContain('单据：付款申请（扮演：账单）');
  expect(plain).toContain('承接第 1 步：卖方签署《采购合同》');
  expect(plain).toContain('金额：¥500.00');
  expect(plain).toContain('备注：');
  expect(plain).toContain('协同闭环待补');
  expect(plain).not.toContain('提交给买方。');
  expect(plain).not.toContain('\u001b');
  expect(renderStoryText(stories, { color: true })).toContain('\u001b');
  expect(renderStoryMarkdown([])).toContain('尚无领域故事');
});

it('renders cyclic branches once in both report indexes', () => {
  const branch = (
    flowId: string,
    storyId: string,
  ): BusinessStoryProjection => ({
    ...stories[0]!,
    flowId,
    storyTitle: flowId,
    forkedFrom: { storyId, stepId: 'request' },
    scenes: [],
  });
  const cyclic = [branch('leaf', 'a'), branch('a', 'b'), branch('b', 'a')];
  expect(
    renderStoryText(cyclic, { color: false }).split('\n').slice(3, 6),
  ).toEqual([
    '- a (a) ← b#request',
    '  - leaf (leaf) ← a#request',
    '  - b (b) ← a#request',
  ]);
  const markdownIndex = renderStoryMarkdown(cyclic)
    .split('\n')
    .filter((line) => /^\s*- /u.test(line));
  expect(markdownIndex).toEqual([
    '- a \\(a\\) ← b\\#request',
    '  - leaf \\(leaf\\) ← a\\#request',
    '  - b \\(b\\) ← a\\#request',
  ]);
});

it('keeps acts out of the story report and opens only the root act in the journey report', () => {
  const story = stories[0]!;
  const original = story.scenes[0]!;
  const journey: BusinessStoryProjection = {
    ...story,
    flowId: 'journey-payment',
    storyTitle: '采购到结算',
    journey: true,
    scenes: [{ ...original, stepIndex: 1 }, original],
    acts: [
      {
        actKey: 'sub2',
        storyId: 'purchase',
        storyTitle: '采购<合同>',
        alias: 'sub2',
        root: false,
        stepIndexes: [1],
        keyReceipts: [],
        handoffTargets: ['payment'],
      },
      {
        actKey: 'payment',
        storyId: 'payment',
        storyTitle: '结算',
        root: true,
        stepIndexes: [2],
        keyReceipts: [],
        handoffTargets: [],
      },
    ],
  };
  expect(renderStoryMarkdown([story, journey])).toEqual(
    renderStoryMarkdown([story]),
  );
  const lines: string[] = [];
  renderJourneyActs(lines, journey.acts!, journey.scenes);
  const result = lines.join('\n');
  expect(result).toContain(
    '<details>\n<summary>第 1 幕 · 采购&lt;合同&gt;（sub2）</summary>',
  );
  expect(result).toContain('<details open>\n<summary>第 2 幕 · 结算</summary>');
  expect(result).toContain('承接第 1 幕第 1 步');
});
