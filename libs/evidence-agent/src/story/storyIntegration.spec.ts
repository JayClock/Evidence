import { fileURLToPath } from 'node:url';

import {
  buildFmCheckReport,
  resolveStoryTraces,
  buildDeterministicWhatIfTriggers,
  evaluateWhatIfTrigger,
  createDomainGraph,
} from '@evidence-poc/evidence-model-core';
import { readModelDirectory } from '@evidence-poc/evidence-model-io';
import { describe, expect, it, vi } from 'vitest';

import { createFlowStoryProjector, extractExceptionStory } from '../index.js';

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
          '../../../evidence-model-core/tests/fixtures/models/shared-evidence-performance',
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
    const triggers = buildDeterministicWhatIfTriggers(
      graph,
      flow.steps,
      request,
    );
    expect(triggers).toMatchObject([
      {
        category: 'missing_confirmation',
        hypothesis: { asOf: '2027-01-03T09:00:00.000Z' },
      },
      {
        category: 'late_confirmation',
        hypothesis: { confirmedAt: '2027-01-03T09:00:00.000Z' },
      },
    ]);
    const trigger = triggers[0]!;
    const local = evaluateWhatIfTrigger(graph, flow.steps, request, trigger);
    expect(local.breached).toBe(true);
    expect(local.completionGap).toEqual({
      requestId: request.entityId,
      ruleId: annual.id,
      deadline: '2027-01-02T09:00:00Z',
    });
    expect(local.ruleOutcomes.map(({ ruleId }) => ruleId)).toEqual([
      'rule.annual-shortfall',
      annual.id,
    ]);
    const draft = {
      kind: 'terminal_escalation',
      storySummary: '业务负责人提交解约通知。',
      condition: '年内未取得收益凭证',
      remedyKind: 'contract_termination',
      handoffName: 'Termination Notice',
      handoffLabel: '解约通知',
    };
    const generate = vi.fn().mockResolvedValue(draft);
    await expect(
      extractExceptionStory(
        {
          model,
          flow,
          currentStep: request,
          triggerSummary: trigger.triggerSummary,
          triggerKind: trigger.category,
          expectedItems: trigger.expectedItems,
          targetedRuleId: trigger.targetedRuleId,
          exceptionStory: '年内没取得收益凭证，业务负责人提交解约通知。',
        },
        { agent: { generate } },
      ),
    ).resolves.toEqual(draft);
    expect(JSON.parse(generate.mock.calls[0]![0].userPrompt)).toMatchObject({
      request: { id: request.entityId },
      triggerSummary: trigger.triggerSummary,
      triggerKind: trigger.category,
      expectedItems: trigger.expectedItems,
      targetedRuleId: annual.id,
      verdict: {
        breached: true,
        structuralBreach: local.structuralBreach,
        completionGap: local.completionGap,
        ruleOutcomes: local.ruleOutcomes,
      },
    });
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
    const graph = createDomainGraph(model);
    const [trigger] = buildDeterministicWhatIfTriggers(
      graph,
      flow.steps,
      current,
    );
    const result = evaluateWhatIfTrigger(graph, flow.steps, current, trigger!);
    expect(result.ruleOutcomes).toContainEqual({
      ruleId: 'rule.late-payment',
      kind: 'breach',
      label: '付款逾期',
      description: '有应付货款的请求已超过约定时限',
      result: true,
    });
    expect(result.breached).toBe(true);
  });
});
