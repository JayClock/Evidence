import path from 'node:path';
import { readModelDirectory } from '@evidence/model-io';
import { executeOperator } from '@evidence/model-session';
import type {
  Assumption,
  DisputePlayback,
  DomainModelDocument,
} from '@evidence/schema';

export const procurementReviewRoot = path.resolve(
  import.meta.dirname,
  '../../../../libs/evidence-model-core/tests/fixtures/regression/commodity-rfp',
);

export const directOrderId = 'direct-order';
export const paymentDecisionId = 'assumption.payment-window';
export const deliveryDecisionId = 'assumption.delivery-window';
export const paymentDisputeId = 'dispute.paid-amount';
export const storyLensScenarios = [
  'normal',
  'decisions',
  'dispute',
  'missing',
  'rule',
  'combined',
] as const;

type StoryLensScenario = (typeof storyLensScenarios)[number];

export function directOrderStep(document: DomainModelDocument, stepId: string) {
  const step = document.stories
    .find(({ id }) => id === directOrderId)
    ?.steps.find(({ id }) => id === stepId);
  if (!step)
    throw new Error(`Missing review fixture step ${directOrderId}#${stepId}`);
  return step;
}

const paymentTarget = { storyId: directOrderId, stepId: 'pay' };

const decisions: Assumption[] = [
  {
    type: 'assumption',
    id: paymentDecisionId,
    category: 'deadline_and_breach',
    status: 'ai_assumed',
    impact: 'high',
    summary: '付款申请多久有效？',
    rationale: '样本只表明申请发出一小时后付款，双方仍需确认期限。',
    currentChoice: '自发出起 24 小时',
    alternatives: [
      {
        id: 'two-days',
        label: '自发出起 48 小时',
        businessEffect: '延后付款截止时间。',
      },
    ],
    targetRefs: [
      {
        storyId: directOrderId,
        stepId: 'bill',
        ruleIds: ['rule.request.payment-deadline'],
      },
    ],
  },
  {
    type: 'assumption',
    id: deliveryDecisionId,
    category: 'deadline_and_breach',
    status: 'ai_assumed',
    impact: 'high',
    summary: '交付申请多久有效？',
    rationale: '样本记录了实际交付时点，双方仍需确认最晚交付时间。',
    currentChoice: '自提交起 72 小时',
    alternatives: [
      {
        id: 'two-days',
        label: '自提交起 48 小时',
        businessEffect: '提前交付截止时间。',
      },
    ],
    targetRefs: [
      {
        storyId: directOrderId,
        stepId: 'ship',
        ruleIds: ['rule.request.delivery-deadline'],
      },
    ],
  },
];

const dispute: DisputePlayback = {
  type: 'dispute_playback',
  id: paymentDisputeId,
  title: '实付金额与合同一致吗？',
  challengerRole: '供货方',
  claim: '请核对是否实付合同约定的 4500 分，并提供渠道流水号。',
  fieldTarget: { targetStepRef: paymentTarget, fieldName: 'paid_minor' },
  evidenceChain: [
    {
      stepRef: paymentTarget,
      evidenceLabel: '渠道支付凭证',
      proofField: 'payment_proof_id',
      explanation: '从该笔支付回执读取渠道流水。',
    },
  ],
  verdict: '对照合同总价、回执与渠道流水后，交由业务方确认。',
  status: 'pending_review',
};

/** Each call reads fresh data from the model-only review fixture. */
export async function loadStoryLensScenario(scenario: StoryLensScenario) {
  const { document: baseDocument, issues } = await readModelDirectory(
    path.join(procurementReviewRoot, '.evidence/model'),
  );
  if (issues.length) throw new Error(JSON.stringify(issues));

  let document = structuredClone(baseDocument);
  if (scenario === 'decisions' || scenario === 'combined') {
    document = executeOperator(document, {
      operator: 'record_assumptions',
      input: { assumptions: structuredClone(decisions) },
    }).document;
  }
  if (scenario === 'dispute' || scenario === 'combined') {
    document = executeOperator(document, {
      operator: 'upsert_dispute_playbacks',
      input: { disputes: [structuredClone(dispute)] },
    }).document;
  }
  return { baseDocument, document, scenario };
}

/** Unsaved projection input. Missing required observations and caller overrides of
 * derived values are rejected by the saved-model validator. Keep the loadable
 * document available for review edits and use this copy for diagnostics only. */
export function storyLensPreviewDraft(
  scenario: StoryLensScenario,
  document: DomainModelDocument,
) {
  const draft = structuredClone(document);
  if (scenario === 'missing' || scenario === 'combined') {
    delete directOrderStep(draft, 'issued').values.invoice_number;
  }
  if (scenario === 'rule') {
    directOrderStep(draft, 'sign').values.total_amount_minor = 4400;
  }
  return draft;
}
