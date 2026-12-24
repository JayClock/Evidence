import { createDomainGraph } from '../model/graph.js';
import { createProcurementModel } from '../testing/modelFixture.js';
import type { FlowStepTrace } from './types.js';
import { collectBlockedStorySteps, whatIfRulesForStep } from './whatIfRules.js';

const step: FlowStepTrace = {
  sequence: 1,
  stepHash: 'first',
  entityId: '186b3e07-8be8-5cea-ad93-f899c416d066',
  entityKind: 'fulfillment_request',
  entityLabel: '付款请求',
  storyId: 'payment',
  stepId: 'pay',
  ref: 'payment#pay',
  origin: 'local',
  actorRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
  activity: '发起',
  asOf: '2026-12-31T00:30:00+08:00',
  basedOn: [],
  gaps: [],
  values: { expired_at: '2026-12-31T01:00:00+08:00' },
};

it('blocks transitive dependents by canonical ref, not reused local IDs', () => {
  const request = {
    ...step,
    storyId: 'parent',
    stepId: 'request',
    ref: 'parent#request',
    sequence: 1,
  };
  const direct = {
    ...step,
    storyId: 'child',
    stepId: 'receipt',
    ref: 'child#receipt',
    sequence: 2,
    basedOn: ['parent#request'],
  };
  const independent = {
    ...step,
    storyId: 'child',
    stepId: 'request',
    ref: 'child#request',
    sequence: 3,
    basedOn: [],
  };
  const dependent = {
    ...step,
    storyId: 'child',
    stepId: 'proof',
    ref: 'child#proof',
    sequence: 4,
    basedOn: ['child#receipt'],
  };
  const unrelated = { ...step, sequence: 5, basedOn: ['child#request'] };
  expect(
    collectBlockedStorySteps(
      {
        source: 'authored',
        steps: [unrelated, dependent, request, direct, independent],
      },
      request,
      { blockedEntityIds: [request.entityId] },
    ),
  ).toEqual([direct, dependent]);
});

it('keeps accepted receipts and review playable while blocking steps that require fulfillment', () => {
  const scenarioStep = (
    sequence: number,
    ref: string,
    ...basedOn: string[]
  ): FlowStepTrace => ({ ...step, sequence, ref, basedOn });
  const request = scenarioStep(1, 'first#request');
  const firstReceipt = scenarioStep(2, 'first#credit-one', request.ref);
  const secondReceipt = scenarioStep(3, 'first#credit-two', request.ref);
  const review = scenarioStep(
    4,
    'first#review',
    firstReceipt.ref,
    secondReceipt.ref,
  );
  const independent = scenarioStep(5, 'second#request');
  const cashLedger = scenarioStep(6, 'ledger#actual-credit', firstReceipt.ref);
  const dependentOnReview = scenarioStep(7, 'production#release', review.ref);
  const dependentOnRequest = scenarioStep(8, 'sales#close', request.ref);
  const next = scenarioStep(9, 'production#ship', dependentOnReview.ref);
  const unrelated = scenarioStep(10, 'second#review', independent.ref);
  expect(
    collectBlockedStorySteps(
      {
        source: 'authored',
        steps: [
          request,
          firstReceipt,
          secondReceipt,
          review,
          independent,
          cashLedger,
          dependentOnReview,
          dependentOnRequest,
          next,
          unrelated,
        ],
      },
      request,
      {
        adjudication: {
          stepRef: review.ref,
          acceptedStepRefs: [firstReceipt.ref, secondReceipt.ref, review.ref],
        },
      },
    ),
  ).toEqual([dependentOnReview, dependentOnRequest, next]);
});

describe('What-If decision rules', () => {
  it('selects only decisions anchored to the current request, in rule ID order', () => {
    const model = createProcurementModel();
    const completion = model.rules[0];
    if (completion?.kind !== 'completion')
      throw new Error('Expected completion rule');
    model.rules.push({
      ...completion,
      id: 'rule.bank-slip',
      kind: 'breach',
      bindings: { slip: { ref: 'bf5e7bcd-5fd6-53e1-af74-aacade851f6a' } },
      expression: 'slip == null',
    });
    completion.bindings = {
      receipts: {
        ref: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
        cardinality: 'many',
      },
    };
    completion.expression = 'receipts.exists(r, r.paid_minor_units > 0)';
    const graph = createDomainGraph(model);
    const decisions = whatIfRulesForStep(graph, step.entityId);
    expect(decisions.map((rule) => rule.id)).toEqual([
      'rule.bank-slip',
      completion.id,
    ]);
    expect(
      whatIfRulesForStep(graph, step.entityId, [
        {
          ...completion,
          trigger: {
            ...completion.trigger,
            requestRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
          },
        },
      ]),
    ).toEqual([]);
    for (const entityId of [
      '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      'bf5e7bcd-5fd6-53e1-af74-aacade851f6a',
      'bec92c11-2455-5e8f-a8c0-07e6e3759259',
    ] as const) {
      expect(whatIfRulesForStep(graph, entityId)).toEqual([]);
      expect(whatIfRulesForStep(graph, entityId, decisions)).toEqual([]);
    }
  });
});
