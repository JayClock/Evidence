import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { readModelRoot } from '../../tests/support/modelRoot.js';
import {
  buildFmCheckReport,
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
