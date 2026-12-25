import type { StoryReadinessReport } from '@evidence/acceptance-compiler';
import { createRehearsablePaymentModel } from '@evidence/model-core/testing';
import { describe, expect, it } from 'vitest';
import { reviewModelChanges } from './ChangeReviewModel';
import { reviewRehearsals } from './ChangeReviewRehearsal';

const failure = {
  storyId: 'payment',
  stepId: 'sign',
  stepSequence: 1,
  entityId: 'contract',
  kind: 'rule_failure',
  category: 'modeling',
  message: '总金额与演练预期不符',
  ruleFailure: { ruleId: 'rule.contract-total' },
} as const;

function readiness(
  status: 'compiled' | 'frontier' | 'waiting_upstream',
): StoryReadinessReport {
  const compiled = status === 'compiled';
  return {
    storyId: 'payment',
    totalSteps: 1,
    compiledPrefixLength: Number(compiled),
    modelingReadyPrefixLength: Number(compiled),
    fullyReady: compiled,
    steps: [
      {
        stepKey: 'payment#sign',
        stepId: 'sign',
        stepSequence: 1,
        status,
        ownGaps: status === 'frontier' ? [failure] : [],
      },
    ],
  };
}

describe('change review across model snapshots', () => {
  it('follows a removed rule through its historical object, story and journey dependencies', () => {
    const before = createRehearsablePaymentModel();
    before.journeys.push({
      type: 'journey',
      id: 'payment-journey',
      title: '完整付款旅程',
      rootStoryId: 'payment',
      prerequisiteBindings: [],
      roleBindings: [],
    });
    const after = structuredClone(before);
    after.rules = after.rules.filter(({ id }) => id !== 'rule.contract-total');
    const impact = reviewModelChanges(before, after);
    expect(impact.find(({ id }) => id === 'rule.contract-total')?.change).toBe(
      'removed',
    );
    const journey = impact.find(({ id }) => id === 'payment-journey');
    expect(journey).toMatchObject({ kind: 'journey', change: 'affected' });
    expect(journey?.reason?.map(({ id }) => id)).toEqual([
      'rule.contract-total',
      before.stories[0]!.steps[0]!.workObjectRef,
      'payment',
    ]);
  });

  it.each([
    ['compiled', 'frontier', 'new'],
    ['frontier', 'frontier', 'persistent'],
    ['frontier', 'compiled', 'cleared'],
    ['frontier', 'waiting_upstream', 'baseline-only'],
    ['waiting_upstream', 'frontier', 'current-only'],
  ] as const)(
    'classifies a failure when the step moves from %s to %s',
    (before, after, status) => {
      const model = createRehearsablePaymentModel();
      const [review] = reviewRehearsals(model, model, [], {
        readiness: {
          before: { kind: 'ready', flows: [readiness(before)] },
          after: { kind: 'ready', flows: [readiness(after)] },
        },
        contract: { kind: 'unavailable', message: '无契约' },
      });
      expect(review?.failures).toMatchObject([{ status, gap: failure }]);
    },
  );
});
