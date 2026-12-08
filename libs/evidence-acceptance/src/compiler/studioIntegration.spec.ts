import {
  createModelSession,
  prepareCommittedTransaction,
} from '@evidence-poc/evidence-model-session';
import { evaluateScenario } from '@evidence-poc/evidence-fulfillment';
import { resolveStoryTraces } from '@evidence-poc/evidence-model-core';
import { createAcceptanceModel } from '@evidence-poc/evidence-api/testing';
import { projectAcceptanceTests } from './projectSuite.js';
import { renderBruno } from '../renderers/bruno/brunoRenderer.js';
import { renderAcceptanceSuite } from '../renderers/suiteRenderer.js';

describe('scenario studio to standard acceptance', () => {
  it('round trips forked stories through traces and Bruno export', () => {
    const model = createAcceptanceModel();
    const parent = model.stories[0]!;
    const fork = {
      operator: 'fork_story' as const,
      input: {
        id: 'branch',
        title: '采购分支',
        primaryContextRef: parent.primaryContextRef,
        forkedFrom: { storyId: parent.id, stepId: 'requested' },
        steps: [
          {
            ...parent.steps[2]!,
            asOf: '2026-03-31T18:00:00+08:00',
            basedOn: ['payment#requested'],
            pathParameters: {
              paymentRequestId: {
                stepRef: 'payment#requested',
                jsonpath: '$.id',
              },
            },
          },
        ],
      },
    };
    const { transaction } = prepareCommittedTransaction(
      model,
      {
        operator: fork.operator,
        rationale: '创建故事分支',
        command: fork,
        baseline: model,
      },
      'agent',
    );
    if (!transaction) throw new Error('Expected a story fork');
    const session = createModelSession({ document: model });
    session.applyCommittedTransaction(transaction);
    const restored = JSON.parse(JSON.stringify(session.getDocument()));
    expect(resolveStoryTraces(restored)).toHaveLength(2);
    const oracle = evaluateScenario(restored, 'branch');
    expect(oracle.at(-1)?.values.total_amount).toBe(500);
    const projection = projectAcceptanceTests(
      restored,
      undefined,
      undefined,
      undefined,
      { includeDerivedNegative: false },
    );
    expect(projection.flows).toHaveLength(2);
    expect(projection.flows.every((f) => f.steps.length === 3)).toBe(true);
    expect(
      renderAcceptanceSuite(projection)['environments/test.bru'],
    ).toContain('2026-03-31T18:00:00+08:00');
    const files = renderBruno(projection);
    expect(Object.values(files).join('\n')).toContain('eq 500');
    expect(
      Object.keys(files).filter((file) =>
        /^(00-smoke|10-happy-path)\/flow-\d+\/folder\.bru$/.test(file),
      ),
    ).toHaveLength(2);
    expect(session.undo()).toBe(true);
    expect(
      projectAcceptanceTests(
        session.getDocument(),
        undefined,
        undefined,
        undefined,
        { includeDerivedNegative: false },
      ).flows,
    ).toHaveLength(1);
  });
});
