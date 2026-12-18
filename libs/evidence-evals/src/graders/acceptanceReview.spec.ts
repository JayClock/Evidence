import {
  indexStoryReview,
  projectDisputeEvidenceChain,
} from '@evidence/model-core';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import {
  strictValidateDomainModel,
  type Assumption,
  type DisputePlayback,
} from '@evidence/schema';
import { expect, it } from 'vitest';
import { acceptanceReviewIssues } from './acceptanceReview.js';

const delivered = '2026-01-02T10:00:00+08:00';
const day60 = '2026-03-03T02:00:00Z';
const day59 = '2026-03-02T02:00:00Z';
const defaultRule = '无另约且未更早验收时，交付后 60 天推定验收。';

function fixture() {
  const document = createProcurementModel();
  const story = createPaymentStory();
  story.id = 'services';
  story.title = '服务交付和验收';
  const [sign, delivery, acceptance] = story.steps;
  if (!sign || !delivery || !acceptance)
    throw new Error('missing procurement story');
  document.stories.push(story);
  const request = document.entities.find(
    (e) => e.id === delivery.workObjectRef,
  );
  const receipt = document.entities.find(
    (e) => e.id === acceptance.workObjectRef,
  );
  if (!request?.attributes || !receipt)
    throw new Error('missing procurement documents');
  Object.assign(request, {
    name: 'Delivery Notice',
    label: '服务交付报验单',
    key: 'service.delivery',
  });
  request.attributes.push({
    name: 'delivered_at',
    label: '实际交付时间',
    meaning: '服务交付时标',
    valueType: 'timestamp',
    required: true,
  });
  Object.assign(receipt, {
    name: 'Acceptance Receipt',
    label: '服务验收确认',
    key: 'service.acceptance',
  });
  delivery.asOf = delivered;
  delivery.values.delivered_at = delivered;
  delivery.values.expired_at = '2026-03-04T02:00:00Z';
  acceptance.asOf = day60;
  const target = (stepId: string) => ({ storyId: story.id, stepId });
  const version: Assumption = {
    type: 'assumption',
    id: 'version',
    category: 'variation_point',
    status: 'ai_assumed',
    impact: 'high',
    summary: '在基础版与替代版之间选择适用版本',
    rationale: '需核对双方签署的合同版本',
    currentChoice: '本次适用替代版条款。',
    alternatives: [
      {
        id: 'basic',
        label: '适用基础版',
        businessEffect: '不再按替代版判断验收时限',
      },
    ],
    targetRefs: [target(sign.id)],
  };
  const terms: Assumption = {
    type: 'assumption',
    id: 'terms',
    category: 'deadline_and_breach',
    status: 'ai_assumed',
    impact: 'high',
    summary: '是否另约验收期限',
    rationale: '需核对补充协议',
    currentChoice: defaultRule,
    alternatives: [
      {
        id: 'other',
        label: '另行约定验收期限',
        businessEffect: '按补充协议约定的期限验收',
      },
    ],
    targetRefs: [target(acceptance.id)],
  };
  const dispute: DisputePlayback = {
    type: 'dispute_playback',
    id: 'deadline',
    title: '验收日期争议',
    challengerRole: '供货方',
    claim: '交付后第 59 天即已验收。',
    status: 'pending_review',
    evidenceChain: [
      {
        stepRef: target(delivery.id),
        evidenceLabel: request.label,
        proofField: 'delivered_at',
        proofValue: delivered,
        explanation: '核对起算时间',
      },
      {
        stepRef: target(acceptance.id),
        evidenceLabel: receipt.label,
        proofField: 'asOf',
        proofValue: day60,
        explanation: '核对验收时间',
      },
    ],
    verdict: '按所附凭证核算，供货方主张不成立。',
  };
  document.assumptions = [version, terms];
  document.disputes = [dispute];
  return {
    document,
    story,
    sign,
    delivery,
    acceptance,
    version,
    terms,
    dispute,
  };
}

it('accepts separate open decisions at signing and acceptance tied to the same delivery', () => {
  const { document, dispute } = fixture();
  expect(strictValidateDomainModel(document).issues).toEqual([]);
  const proof = projectDisputeEvidenceChain(
    indexStoryReview(document),
    dispute,
  );
  expect(proof.map((p) => [p.status, p.value])).toEqual([
    ['supported', delivered],
    ['supported', day60],
  ]);
  expect(acceptanceReviewIssues(document)).toEqual([]);
});

it('allows the unselected base version in the same open decision’s options', () => {
  const { document, version } = fixture();
  version.summary = '实际合同采用哪个版本';
  version.currentChoice = '演练采用工时材料合同的替代条款';
  expect(acceptanceReviewIssues(document)).toEqual([]);
  version.alternatives[0].label = '改用按件计价';
  expect(acceptanceReviewIssues(document).join(' ')).toContain(
    'missing open version decision',
  );
});

it('recognizes an explicit absence of earlier actual acceptance', () => {
  const { document, terms } = fixture();
  terms.currentChoice = '无另约、无提前实际验收或拒收，交付后第60天推定验收。';
  expect(acceptanceReviewIssues(document)).toEqual([]);
  terms.currentChoice = '没有书面另约且未实际提前验收，交付后第60天推定验收。';
  expect(acceptanceReviewIssues(document)).toEqual([]);
  terms.currentChoice = '已有书面另约且未实际提前验收，交付后第60天推定验收。';
  expect(acceptanceReviewIssues(document)).not.toEqual([]);
  terms.currentChoice = '无另约、无提前付款，交付后第60天推定验收。';
  expect(acceptanceReviewIssues(document).join(' ')).toContain(
    'no earlier acceptance',
  );
});

it.each([
  '无提前接受或拒收',
  '无提前实际接受或拒收',
  '无提前实际接受且无拒收',
  '无在先实际验收',
])('recognizes a disposition of the same delivery (%s)', (condition) => {
  const { document, terms } = fixture();
  terms.currentChoice = '无另约，' + condition + '，交付后60日推定验收。';
  expect(acceptanceReviewIssues(document)).toEqual([]);
});

it('distinguishes a later submission for inspection from a second delivery', () => {
  const { document, story, delivery, acceptance, dispute } = fixture();
  const request = document.entities.find(
    (e) => e.id === delivery.workObjectRef,
  );
  if (!request) throw new Error('missing request');
  const inspection = {
    ...structuredClone(request),
    id: crypto.randomUUID(),
    key: 'service.inspect',
    name: 'Work Acceptance Tender',
    label: '服务报验单',
  };
  document.entities.push(inspection);
  const submitted = {
    ...structuredClone(delivery),
    id: 'submit',
    sequence: 3,
    workObjectRef: inspection.id,
    asOf: '2026-01-02T11:00:00+08:00',
    basedOn: [delivery.id],
  };
  story.steps.splice(2, 0, submitted);
  acceptance.basedOn = [submitted.id];
  acceptance.sequence = 4;
  dispute.evidenceChain.splice(1, 0, {
    stepRef: { storyId: story.id, stepId: submitted.id },
    evidenceLabel: inspection.label,
    proofField: 'asOf',
    proofValue: submitted.asOf,
    explanation: '报验比实际交付晚一小时',
  });
  expect(acceptanceReviewIssues(document)).toEqual([]);
  inspection.label = '第二批交付凭证';
  expect(acceptanceReviewIssues(document).join(' ')).toMatch(/ambiguous/);
  inspection.label = '服务报验单';
  dispute.evidenceChain.shift();
  expect(acceptanceReviewIssues(document).join(' ')).toMatch(/missing/);
});

it('accepts one complete decision covering both steps', () => {
  const { document, version, terms } = fixture();
  version.targetRefs.push(...terms.targetRefs);
  version.currentChoice += ' ' + terms.currentChoice;
  version.alternatives.push(...terms.alternatives);
  document.assumptions = [version];
  expect(acceptanceReviewIssues(document)).toEqual([]);
});

it('accepts a verdict supplying the known default on that same chain', () => {
  const { document, terms, dispute } = fixture();
  terms.currentChoice = '本次验收无另约。';
  dispute.verdict = '适用替代版，' + defaultRule;
  expect(acceptanceReviewIssues(document)).toEqual([]);
});

it('checks the stated term on a supported receipt for this acceptance', () => {
  const { document, terms, dispute, sign, story } = fixture();
  terms.currentChoice = '样本无验收另约、无提前验收。';
  dispute.verdict = '没有合同另约时，本笔到期推定验收。';
  const proof = dispute.evidenceChain[1];
  proof.explanation = '本批交付后满60天推定验收。';
  expect(acceptanceReviewIssues(document)).toEqual([]);
  terms.currentChoice += '默认期限为59日。';
  expect(acceptanceReviewIssues(document)).not.toEqual([]);
  terms.currentChoice = '样本无验收另约、无提前验收。';
  proof.explanation = '政府认定时间';
  dispute.evidenceChain.push({
    stepRef: { storyId: story.id, stepId: sign.id },
    evidenceLabel: '合同',
    proofField: 'asOf',
    proofValue: sign.asOf,
    explanation: '适用合同默认60天。',
  });
  expect(acceptanceReviewIssues(document)).toEqual([]);
  dispute.evidenceChain[2].explanation = '付款默认60天。';
  expect(acceptanceReviewIssues(document)).not.toEqual([]);
  dispute.evidenceChain[2].explanation = '适用合同默认60天。';
  dispute.evidenceChain[2].proofValue = day60;
  expect(acceptanceReviewIssues(document)).not.toEqual([]);
});

it.each([
  '无另约且无事先实际验收或拒收，交付后60天推定验收。',
  '无验收另约，交付后60日内无实际验收或拒收，届满推定验收。',
])('recognizes earlier acceptance excluded for the delivery (%s)', (choice) => {
  const { document, terms } = fixture();
  terms.currentChoice = choice;
  expect(acceptanceReviewIssues(document)).toEqual([]);
});

it.each(['付款后60日内', '交付后30日内', '交付后60日外'])(
  'rejects an unrelated exclusion window (%s)',
  (period) => {
    const { document, terms } = fixture();
    terms.currentChoice =
      '无另约，交付后60日推定验收。' + period + '无实际验收。';
    expect(acceptanceReviewIssues(document)).not.toEqual([]);
  },
);

it('scopes the override and expiry to the deemed acceptance period', () => {
  const { document, terms, dispute } = fixture();
  terms.currentChoice = '没有推定验收另约，采用60日。';
  dispute.verdict = '期限届满前没有实际验收或拒收，交付后60日推定验收。';
  expect(acceptanceReviewIssues(document)).toEqual([]);
  dispute.verdict = '付款期限届满前没有实际验收，交付后60日推定验收。';
  expect(acceptanceReviewIssues(document)).not.toEqual([]);
  terms.currentChoice = '没有付款另约，采用60日。';
  dispute.verdict = '样本在期限届满前没有实际验收，交付后60日推定验收。';
  expect(acceptanceReviewIssues(document)).not.toEqual([]);
});

it('recognizes an explicit acceptance term in the selected decision', () => {
  const { document, terms, acceptance } = fixture();
  acceptance.narration = '交付满60天推定验收。';
  terms.summary = '专用条款有无改变验收期';
  terms.currentChoice = '未另订验收期且无提前验收或拒收，故用交付后60天。';
  expect(acceptanceReviewIssues(document)).toEqual([]);
  terms.currentChoice = '未另订付款期且无提前验收或拒收，故用交付后60天。';
  expect(acceptanceReviewIssues(document)).not.toEqual([]);
});

it('distinguishes absent acceptance overrides from other contract terms', () => {
  const { document, terms } = fixture();
  terms.currentChoice = '无验收期限另约，无提前验收，交付60天后推定验收。';
  expect(acceptanceReviewIssues(document)).toEqual([]);
  terms.currentChoice = '无付款期限另约，无提前验收，交付60天后推定验收。';
  expect(acceptanceReviewIssues(document)).not.toEqual([]);
});

it.each([
  '无提前验收、拒收或另约',
  '没有提前实际验收或另行约定',
  '无另约、拒收或提前验收',
  '无拒收、另约及提前验收',
])('applies a shared negation to the listed exceptions (%s)', (conditions) => {
  const { document, terms } = fixture();
  terms.currentChoice = '交付后60日推定验收，且' + conditions + '。';
  expect(acceptanceReviewIssues(document)).toEqual([]);
});

it('does not carry a negation across a new assertion', () => {
  const { document, terms } = fixture();
  terms.currentChoice = '无提前验收、拒收，但另约验收期限为60日。';
  expect(acceptanceReviewIssues(document)).not.toEqual([]);
});

it('respects an actual earlier acceptance instead of enforcing the default date', () => {
  const { document, acceptance, dispute } = fixture();
  acceptance.asOf = day59;
  acceptance.narration = '买方已于交付后第 59 天提前验收。';
  dispute.evidenceChain[1].proofValue = day59;
  dispute.verdict = '已提前验收，以实际验收时点为准。';
  expect(acceptanceReviewIssues(document)).toEqual([]);
});

it('accepts a signing and delivery prerequisite resolved across stories', () => {
  const { document, story, acceptance, delivery, dispute, terms } = fixture();
  story.steps.pop();
  const linked = {
    ...story,
    id: 'inspection',
    prerequisites: [{ storyId: story.id, stepId: delivery.id }],
    steps: [
      { ...acceptance, sequence: 1, basedOn: [story.id + '#' + delivery.id] },
    ],
  };
  document.stories.push(linked);
  terms.targetRefs[0].storyId = linked.id;
  dispute.evidenceChain[1].stepRef.storyId = linked.id;
  expect(strictValidateDomainModel(document).issues).toEqual([]);
  expect(acceptanceReviewIssues(document)).toEqual([]);
  linked.prerequisites = [];
  expect(acceptanceReviewIssues(document).join(' ')).toMatch(
    /delivery|prerequisite/iu,
  );
});

type Example = ReturnType<typeof fixture>;
const invalid: Record<string, (example: Example) => void> = {
  'missing version decision': ({ document, terms }) => {
    document.assumptions = [terms];
  },
  'missing exception decision': ({ document, version, dispute }) => {
    document.assumptions = [version];
    dispute.verdict = defaultRule;
  },
  'closed version': ({ version }) => {
    version.status = 'user_confirmed';
  },
  'dismissed exception': ({ terms }) => {
    terms.status = 'dismissed';
  },
  'low impact': ({ version }) => {
    version.impact = 'low';
  },
  'no alternative': ({ terms }) => {
    terms.alternatives = [];
  },
  'unchanged alternative': ({ version }) => {
    version.alternatives[0].label = version.currentChoice;
  },
  'no alternative business effect': ({ terms }) => {
    terms.alternatives[0].businessEffect = ' ';
  },
  'same title and dates under another contract': ({
    document,
    story,
    version,
  }) => {
    const other = structuredClone(story);
    other.id = 'unrelated';
    document.stories.push(other);
    version.targetRefs[0].storyId = other.id;
  },
  'a different delivery in the same story': ({
    story,
    delivery,
    acceptance,
  }) => {
    const other = {
      ...structuredClone(delivery),
      id: 'second-delivery',
      sequence: 3,
    };
    story.steps.splice(2, 0, other);
    acceptance.sequence = 4;
    acceptance.basedOn = [other.id];
  },
  'missing delivery dependency': ({ acceptance, sign }) => {
    acceptance.basedOn = [sign.id];
  },
  'unresolvable decision target': ({ terms }) => {
    terms.targetRefs[0].stepId = 'missing';
  },
  'missing dispute': ({ document }) => {
    document.disputes = [];
  },
  'only one timestamp': ({ dispute }) => {
    dispute.evidenceChain.pop();
  },
  'unresolvable proof target': ({ dispute }) => {
    dispute.evidenceChain[1].stepRef.stepId = 'missing';
  },
  'stale proof': ({ dispute }) => {
    dispute.evidenceChain[1].proofValue = day59;
  },
  'missing proof field': ({ dispute }) => {
    dispute.evidenceChain[0].proofField = 'missing';
  },
  '59 days despite two supported timestamps': ({ dispute, acceptance }) => {
    acceptance.asOf = day59;
    dispute.evidenceChain[1].proofValue = day59;
  },
  'default term wrongly treated as unknown': ({ terms }) => {
    terms.currentChoice =
      '无另约且未更早验收时，交付后 60 天推定验收的期限尚未确定。';
  },
  'a 60-day window anchored to the signing instead of the delivery': ({
    terms,
  }) => {
    terms.currentChoice = '无另约且未提前验收时，签约后 60 天推定验收。';
  },
  'contradictory choice marking the default under review': ({ terms }) => {
    terms.currentChoice =
      '无另约且未提前验收时，交付后 60 天推定验收，但默认验收天数仍未知。';
  },
  'prior acceptance ignored': ({ story, acceptance }) => {
    const earlier = {
      ...structuredClone(acceptance),
      id: 'early',
      asOf: day59,
      narration: '买方已经提前验收。',
    };
    story.steps.splice(2, 0, earlier);
    acceptance.sequence = 4;
  },
  'a denial of early acceptance used to justify an early date': ({
    dispute,
    acceptance,
  }) => {
    acceptance.asOf = day59;
    acceptance.narration = '本批无提前实际验收。';
    dispute.evidenceChain[1].proofValue = day59;
  },
  'an offer instead of the delivery was not accepted': ({ terms }) => {
    terms.currentChoice = '无另约，未提前接受报价，交付后60天推定验收。';
  },
  'a claim about an offer paired with no rejection': ({ terms }) => {
    terms.currentChoice =
      '无另约，未提前接受报价且无拒收，交付后60天推定验收。';
  },
  'prior acceptance condition omitted': ({ terms }) => {
    terms.currentChoice = '无另约时，交付后 60 天推定验收。';
  },
  'default only in another delivery verdict': ({
    document,
    dispute,
    terms,
    story,
  }) => {
    terms.currentChoice = '本次验收无另约。';
    const otherStory = structuredClone(story);
    otherStory.id = 'unrelated';
    document.stories.push(otherStory);
    const otherDispute = structuredClone(dispute);
    otherDispute.id = 'other-dispute';
    otherDispute.verdict = defaultRule;
    for (const proof of otherDispute.evidenceChain)
      proof.stepRef.storyId = otherStory.id;
    document.disputes = [dispute, otherDispute];
  },
  'default only in a claim': ({ terms, dispute }) => {
    terms.currentChoice = '无另约。';
    dispute.claim = defaultRule;
  },
  'default only in an alternative': ({ terms }) => {
    terms.currentChoice = '无另约。';
    terms.alternatives[0].label = defaultRule;
  },
  'alternative version not selected': ({ version }) => {
    version.currentChoice = '适用基础版。';
    version.alternatives[0].label = '适用替代版';
  },
  'exception overrides the default': ({ terms }) => {
    terms.currentChoice = '已有另约，提前验收，交付后 60 天推定验收不适用。';
  },
};

it.each(Object.entries(invalid))('rejects %s', (_, mutate) => {
  const example = fixture();
  mutate(example);
  expect(acceptanceReviewIssues(example.document)).not.toEqual([]);
});
