import {
  createModelSession,
  prepareCommittedTransaction,
  type OperatorCommand,
} from '@evidence/model-session';
import { evaluateScenario } from '@evidence/fulfillment';
import { resolveStoryTraces } from '@evidence/model-core';
import { createAcceptanceModel } from '@evidence/api/testing';
import { projectAcceptanceTests } from './projectSuite.js';

describe('scenario studio to standard acceptance', () => {
  it('recompiles forked stories after a session edit and undo', () => {
    const model = createAcceptanceModel();
    const parent = model.stories[0]!;
    const fork = {
      operator: 'upsert_stories',
      input: {
        stories: [
          {
            kind: 'fulfillment',
            story: {
              type: 'story',
              kind: 'breach_branch',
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
          },
        ],
      },
    } satisfies OperatorCommand<'upsert_stories'>;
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
    expect(projection.flows).toHaveLength(3);
    expect(
      projection.flows.every(
        (f) =>
          f.steps.filter(({ route }) => route.method === 'POST').length === 3,
      ),
    ).toBe(true);
    expect(
      projection.flows.find(({ id }) => id === 'branch')?.steps.at(-1),
    ).toMatchObject({
      asOf: '2026-03-31T18:00:00+08:00',
      assertions: {
        '$["total_amount"]': 500,
        '$["confirmed_at"]': '2026-03-31T18:00:00+08:00',
      },
    });
    expect(session.undo()).toBe(true);
    expect(
      projectAcceptanceTests(
        session.getDocument(),
        undefined,
        undefined,
        undefined,
        { includeDerivedNegative: false },
      ).flows,
    ).toHaveLength(2);
  });
});
