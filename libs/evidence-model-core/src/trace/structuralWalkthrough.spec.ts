import { expect, it } from 'vitest';
import {
  createPaymentStory,
  createProcurementModel,
} from '../testing/modelFixture.js';
import { projectModelStories } from '../story/flowStoryProjector.js';

it('walks an uncovered contract in dependency order without making authored facts', () => {
  const model = createProcurementModel();
  model.stories = [];
  const before = structuredClone(model);
  const { flows, selected } = projectModelStories(model);
  expect(flows.length).toBeGreaterThan(0);
  expect(selected?.projection.source).toBe('structural');
  expect(
    flows.every(
      ({ source, steps }) =>
        source === 'structural' &&
        steps.every(
          ({ asOf, values }) =>
            asOf === undefined && Object.keys(values).length === 0,
        ),
    ),
  ).toBe(true);
  for (const flow of flows) {
    const emitted = new Set<string>();
    for (const step of flow.steps) {
      expect(step.basedOn.every((ref) => emitted.has(ref))).toBe(true);
      emitted.add(step.ref);
    }
  }
  expect(
    projectModelStories({
      ...model,
      entities: [...model.entities].reverse(),
      relationships: [...model.relationships].reverse(),
    }).flows.map(({ flowId, steps }) => [
      flowId,
      steps.map(({ entityId }) => entityId),
    ]),
  ).toEqual(
    flows.map(({ flowId, steps }) => [
      flowId,
      steps.map(({ entityId }) => entityId),
    ]),
  );
  expect(model).toEqual(before);
});

it('reports a missing standard time attribute as a modeling gap, not a rehearsal date', () => {
  const model = createProcurementModel();
  model.stories = [];
  const receipt = model.entities.find(
    ({ category, kind }) => category === 'evidence' && kind === 'contract',
  )!;
  receipt.attributes = receipt.attributes?.filter(({ timeRole }) => !timeRole);
  const { projections } = projectModelStories(model, { allFlows: true });
  const scene = projections
    .flatMap(({ scenes }) => scenes)
    .find(({ activity }) => activity.workObject.entityId === receipt.id);
  expect(scene).toMatchObject({
    timing: { displayDate: '未设演练时点' },
    documentCard: { statusLabel: '仅预览' },
  });
  expect(scene?.narrative.prose).toContain(
    '此步骤由现有业务关系推导，等待补充故事示例',
  );
  expect(scene?.gapSlots).toContainEqual(
    expect.objectContaining({
      kind: 'missing_time_attribute',
      category: 'modeling',
      label: '补齐标准时间属性',
    }),
  );
  expect(scene?.gapSlots?.some(({ category }) => category === 'example')).toBe(
    false,
  );
});

it('prefers a saved story while continuing to project other uncovered contexts', () => {
  const model = createProcurementModel();
  const story = createPaymentStory();
  model.stories = [story];
  const receipt = model.entities.find(
    ({ category }) => category === 'evidence',
  )!;
  if (receipt.category !== 'evidence')
    throw new Error('Expected fixture evidence');
  model.entities.push({
    type: 'entity',
    category: 'evidence',
    kind: 'other_evidence',
    id: '8c18840e-68a5-492e-a4e3-8158431aba57',
    name: 'Orphan',
    key: 'evidence.orphan',
    contextRef: undefined as never,
    label: '待归属凭证',
  });
  const { flows, selected } = projectModelStories(model);
  expect(selected?.flow.flowId).toBe(story.id);
  expect(
    flows.some(
      ({ flowId }) => flowId === `structural:${story.primaryContextRef}`,
    ),
  ).toBe(false);
  expect(flows.some(({ source }) => source === 'structural')).toBe(true);
});
