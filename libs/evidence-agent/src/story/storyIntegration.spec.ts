import { fileURLToPath } from 'node:url';

import {
  buildFmCheckReport,
  resolveStoryTraces,
  buildDeterministicFallbackChallenges,
  createDomainGraph,
  whatIfDecisionRules,
} from '@evidence-poc/evidence-model-core';
import { readModelDirectory } from '@evidence-poc/evidence-model-io';
import { describe, expect, it, vi } from 'vitest';

import {
  createFlowStoryProjector,
  createStoryNarrator,
  projectStoryFacts,
  simulateWhatIf,
  WHAT_IF_CHALLENGE_SUGGESTION_PROMPT,
} from '../index.js';

const acceptanceModel = async (name: string) => {
  const { document, issues } = await readModelDirectory(
    fileURLToPath(
      new URL(
        `../../../evidence-model-core/tests/fixtures/acceptance/${name}/.evidence/model`,
        import.meta.url,
      ),
    ),
  );
  expect(issues).toEqual([]);
  return document;
};

describe('M1 trace to M2 story integration', () => {
  it('keeps the annual target fixed and verifies an overdue request with its derived deadline', async () => {
    const { document: model } = await readModelDirectory(
      fileURLToPath(
        new URL(
          '../../../../examples/shared-settlement/.evidence/model',
          import.meta.url,
        ),
      ),
    );
    const annual = model.rules.find(
      ({ id }) => id === 'rule.request.annual-target-completed',
    )!;
    model.rules.push({
      ...annual,
      id: 'rule.annual-shortfall',
      kind: 'breach',
      expression:
        'results.exists(c, request.target_amount_minor > c.amount_minor)',
    });
    const graph = createDomainGraph(model);
    const flow = resolveStoryTraces(model)[0]!;
    const request = flow.steps.find(
      (step) => step.entityId === 'request.annual-target',
    )!;
    const requestCards = buildDeterministicFallbackChallenges(
      graph,
      flow.steps,
      request,
      whatIfDecisionRules(graph, request.entityId),
    );
    expect(requestCards).toMatchObject([
      {
        category: 'overdue',
        hypothesisDraft: { asOf: '2027-01-03T09:00:00.000Z' },
      },
    ]);
    expect(requestCards[0]?.hypothesisDraft?.values).toBeUndefined();
    expect(requestCards[0]?.question).toContain('次日（2027年1月3日）');
    const [overdueCard] = requestCards;
    const local = await simulateWhatIf(
      {
        model,
        flow,
        currentStep: { storyId: request.storyId, stepId: request.stepId },
        hypothesisQuestion: overdueCard!.question,
        hypothesis: overdueCard!.hypothesisDraft,
      },
      { explanation: 'local' },
    );
    expect(local.completionGap).toEqual({
      requestId: request.entityId,
      ruleId: annual.id,
      deadline: '2027-01-02T09:00:00Z',
    });
    expect(local.ruleOutcomes.map(({ ruleId }) => ruleId)).toEqual([
      'rule.annual-shortfall',
      annual.id,
    ]);
    expect(local.businessImpactExplanation).toMatch(
      /2027年1月3日.*业务负责人.*《年度收入考核指标》.*财务结算方尚未出具《跨业务分成收益凭证》.*500,000\.00元.*履约条件未达成.*后续步骤将被阻断/u,
    );
    expect(local.businessImpactExplanation).not.toMatch(
      /罚金|rule\.|T09:|最小单位|条件不成立/u,
    );
    expect(local.businessImpactExplanation.length).toBeLessThanOrEqual(150);
    const scene = projectStoryFacts(flow, model).scenes.find(
      (scene) => scene.stepIndex === request.sequence,
    )!;
    const suggestion = {
      id: 'lower',
      category: 'deficit',
      label: '下调指标',
      question: '如果年度指标降到 2500 万，会怎样？',
      targetedRuleId: annual.id,
      hypothesisDraft: { values: { target_amount_minor: 25_000_000 } },
    };
    const overdue = {
      id: 'overdue',
      category: 'overdue',
      label: '逾期三天',
      question: '如果年度指标到期三天后仍未入账，会怎样？',
      targetedRuleId: annual.id,
      hypothesisDraft: { asOf: '2027-01-05T09:00:00Z' },
    };
    const narrator = createStoryNarrator({
      agent: {
        generate: async ({ systemPrompt }) =>
          systemPrompt === WHAT_IF_CHALLENGE_SUGGESTION_PROMPT
            ? {
                challenges: [
                  suggestion,
                  {
                    ...overdue,
                    id: 'early',
                    question: '如果明天仍未入账？',
                    hypothesisDraft: { asOf: '2026-01-03T09:00:00Z' },
                  },
                  overdue,
                ],
              }
            : { headline: '年度收入考核', prose: '约定年度收入指标。' },
      },
    });
    expect(
      (
        await narrator.enrichStep(scene, [], {
          flowId: flow.flowId,
          challengeSource: { graph, steps: flow.steps, current: request },
        })
      )?.challenges,
    ).toEqual([overdue]);
  });

  it.each(['procurement', 'procurement-deposit'])(
    'projects %s and regenerates the edited request against its history',
    async (name) => {
      const model = await acceptanceModel(name);
      const { report } = buildFmCheckReport({ model });
      const flows = resolveStoryTraces(model, report);
      const generate = vi.fn().mockResolvedValue({
        headline: '核对业务凭证',
        prose: '核对业务凭证。',
      });
      const projector = createFlowStoryProjector({ agent: { generate } });
      for (const flow of flows) {
        const projection = await projector.project(flow, model);
        expect(projection.scenes).toHaveLength(flow.steps.length);
        expect(projection.scenes.map(({ stepHash }) => stepHash)).toEqual(
          flow.steps.map(({ stepHash }) => stepHash),
        );
        for (const [index, scene] of projection.scenes.entries()) {
          expect(
            [
              ...scene.documentCard.keyAttributes,
              ...scene.documentCard.generalAttributes,
            ]
              .map(({ name }) => name)
              .sort(),
          ).toEqual(Object.keys(flow.steps[index]!.values).sort());
          expect(scene.expectation?.isControlGap ?? false).toBe(
            flow.steps[index]!.gaps.length > 0 &&
              !scene.activity.rejectedExample,
          );
        }
      }
      const initialCalls = generate.mock.calls.length;
      expect(initialCalls).toBe(
        flows.reduce((count, flow) => count + flow.steps.length, 0),
      );
      model.stories
        .flatMap((s) => s.steps)
        .find(
          (step) => step.workObjectRef === 'request.payment',
        )!.values.quantity = 12;
      const nextReport = buildFmCheckReport({ model }).report;
      for (const flow of resolveStoryTraces(model, nextReport))
        await projector.project(flow, model);
      expect(generate).toHaveBeenCalledTimes(initialCalls + 1);
    },
  );

  it('runs native derivations and a deadline decision on a real declared payment trace', async () => {
    const model = await acceptanceModel('procurement');
    const request = model.entities.find(({ id }) => id === 'request.payment')!;
    const total = {
      name: 'requested_total',
      label: '请求总额',
      meaning: '按数量与单价计算',
      valueType: 'decimal' as const,
      derivedByRuleRef: 'rule.requested-total',
    };
    request.attributes!.push(total);
    model.rules.push({
      ...model.rules[0]!,
      id: total.derivedByRuleRef,
      target: { entityRef: request.id, attribute: total.name },
    });
    model.rules.push({
      type: 'rule',
      id: 'rule.late-payment',
      kind: 'breach',
      label: '付款逾期',
      description: '有应付货款的请求已超过约定时限',
      contextRef: 'context.procurement',
      bindings: {
        asOf: { type: 'timestamp' },
        request: { ref: 'request.payment' },
      },
      expression: 'asOf > request.expired_at && request.requested_total > 0.0',
      resultType: 'bool',
    });
    const flow = resolveStoryTraces(model)[0]!;
    const current = flow.steps.find(({ entityId }) => entityId === request.id)!;
    const generate = vi.fn().mockResolvedValue({
      businessImpactExplanation:
        '本次付款超过合同约定的付款期限，触发逾期判定。',
    });
    const result = await simulateWhatIf(
      {
        model,
        flow,
        currentStep: { storyId: current.storyId, stepId: current.stepId },
        hypothesisQuestion: '如果请求12件且到了4月2日仍未付款会怎样？',
        hypothesis: {
          asOf: '2026-04-02T10:00:00Z',
          values: { quantity: 12 },
        },
      },
      { agent: { generate } },
    );
    expect(result.ruleOutcome).toEqual({
      ruleId: 'rule.late-payment',
      kind: 'breach',
      label: '付款逾期',
      description: '有应付货款的请求已超过约定时限',
      result: true,
    });
    expect(
      JSON.parse(generate.mock.calls[0]![0].userPrompt).currentFacts,
    ).toContainEqual({ label: total.label, value: '600' });
  });
});
