import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { readModelRoot } from '../../tests/support/modelRoot.js';
import {
  buildFmCheckReport,
  projectModelStories,
  projectStoryFacts,
  resolveStoryTraces,
} from '../index.js';

const acceptanceModel = async (name: string) => {
  const { document, issues } = await readModelRoot(
    fileURLToPath(
      new URL(
        `../../tests/fixtures/acceptance/${name}/.evidence/model`,
        import.meta.url,
      ),
    ),
  );
  expect(issues).toEqual([]);
  return document;
};

describe('M1 trace to M2 story integration', () => {
  it('keeps quotation and delivery support in both narration modes without changing scene facts', async () => {
    const { document, issues } = await readModelRoot(
      fileURLToPath(
        new URL(
          '../../tests/fixtures/regression/commodity-rfp/.evidence/model',
          import.meta.url,
        ),
      ),
    );
    expect(issues).toEqual([]);
    const recorded = projectModelStories(document, {
      strict: true,
      allFlows: true,
    }).projections;
    const withoutNarration = {
      ...document,
      stories: document.stories.map((story) => ({
        ...story,
        steps: story.steps.map((step) => ({ ...step, narration: undefined })),
      })),
    };
    const baseline = projectModelStories(withoutNarration, {
      strict: true,
      allFlows: true,
    }).projections;
    expect(recorded.map(({ flowId }) => flowId)).toEqual(
      expect.arrayContaining(['direct-order', 'order-from-quotation']),
    );
    expect(
      baseline.map(({ scenes }) =>
        scenes.map(({ narrative, ...facts }) => ({
          ...facts,
          headline: narrative.headline,
        })),
      ),
    ).toEqual(
      recorded.map(({ scenes }) =>
        scenes.map(({ narrative, ...facts }) => ({
          ...facts,
          headline: narrative.headline,
        })),
      ),
    );
    for (const [status, projections] of [
      ['recorded', recorded],
      ['baseline', baseline],
    ] as const) {
      for (const { flowId, scenes } of projections) {
        const byStep = new Map(
          scenes.map(({ stepId, narrative }) => [stepId, narrative]),
        );
        if (flowId === 'order-from-quotation-procurement-negotiation') {
          expect(byStep.get('quote')?.prose).toContain('12.50元');
          continue;
        }
        for (const [stepId, terms] of [
          ['pay', ['快捷支付渠道', '《支付凭证》']],
          ['deliver', ['仓储履约服务', '《发货单》']],
          ['issued', ['税务开票服务', '《电子发票》', '《发票开具确认》']],
        ] as const) {
          const narration = byStep.get(stepId);
          expect(narration?.status).toBe(status);
          for (const term of terms) expect(narration?.prose).toContain(term);
        }
        expect(
          scenes.map(({ narrative }) => narrative.prose).join('\n'),
        ).not.toMatch(
          /价格计算器|capability-output|plays_role|other_evidence|role\.(?:domain|evidence|context|third_party)|[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}/iu,
        );
      }
    }
  });

  it.each(['procurement', 'procurement-deposit'])(
    'projects %s with recorded narration and deterministic facts',
    async (name) => {
      const model = await acceptanceModel(name);
      const { report } = buildFmCheckReport({ model });
      const flows = resolveStoryTraces(model, report);
      for (const flow of flows) {
        const projection = projectStoryFacts(flow, model);
        expect(projection.scenes).toHaveLength(flow.steps.length);
        expect(projection.scenes.map(({ stepHash }) => stepHash)).toEqual(
          flow.steps.map(({ stepHash }) => stepHash),
        );
        for (const [index, scene] of projection.scenes.entries()) {
          expect(
            [
              ...scene.documentCard.submittedFields,
              ...scene.documentCard.systemFields,
            ]
              .map(({ name }) => name)
              .sort(),
          ).toEqual(
            Object.keys(flow.steps[index]!.values)
              .filter((name) => name !== 'id' && name !== 'ref')
              .sort(),
          );
          expect(scene.expectation?.isControlGap ?? false).toBe(
            flow.steps[index]!.gaps.length > 0,
          );
        }
      }
      const step = model.stories[0]!.steps[0]!;
      step.narration = '采购双方以本次业务凭证作为后续协作依据。';
      const related = resolveStoryTraces(model, report)[0]!;
      expect(
        projectStoryFacts(related, model).scenes[0]?.narrative,
      ).toMatchObject({
        status: 'recorded',
        prose: step.narration,
      });
    },
  );
});
