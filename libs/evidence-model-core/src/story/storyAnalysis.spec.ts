import { fileURLToPath } from 'node:url';

import { expect, it } from 'vitest';

import { readModelRoot } from '../../tests/support/modelRoot.js';
import {
  analyzeStoryFlows,
  applyStoryAnalysis,
  createStoryIndex,
  projectModelStories,
  type FlowReadinessInput,
  type StoryStateChangeObservation,
} from '../index.js';
import { createProcurementModel } from '../testing/modelFixture.js';

async function fixture(name: string) {
  const { document, issues } = await readModelRoot(
    fileURLToPath(
      new URL(`../../tests/fixtures/${name}/.evidence/model`, import.meta.url),
    ),
  );
  expect(issues).toEqual([]);
  return document;
}

const paymentReadiness: FlowReadinessInput = {
  storyId: 'payment',
  compiledPrefixLength: 1,
  modelingReadyPrefixLength: 3,
  frontierStepSequence: 2,
  frontierCategory: 'example',
  steps: [
    { stepSequence: 1, status: 'compiled', ownGaps: [] },
    {
      stepSequence: 2,
      status: 'frontier',
      ownGaps: [
        {
          kind: 'missing_required_observation',
          category: 'example',
          message: '验收样例需补齐凭证编号',
          fieldName: 'receipt_number',
        },
      ],
    },
    { stepSequence: 3, status: 'waiting_upstream', ownGaps: [] },
  ],
};

it('merges the legacy readiness findings into a real receipt without rebuilding the body', async () => {
  const model = await fixture('acceptance/procurement');
  const index = createStoryIndex(model);
  const { projection } = index.read('payment');
  expect(projection).not.toHaveProperty('prefixProgress');
  expect(projection.scenes[0]?.documentCard.referenceCode).toBe(
    'agreement-001',
  );
  expect(projection.scenes[0]).not.toHaveProperty('acceptanceStatus');
  expect(() => index.read('Payment')).toThrow('STORY_NOT_FOUND');
  expect(() => index.step('payment', 'signed')).toThrow('STEP_NOT_FOUND');
  expect(() => index.step('missing', 'payment#signed')).toThrow(
    'STEP_NOT_FOUND',
  );

  const readiness = [paymentReadiness];
  const analysis = analyzeStoryFlows(model, readiness, index).find(
    ({ flowId }) => flowId === 'payment',
  )!;
  const merged = applyStoryAnalysis(projection, analysis);
  const full = projectModelStories(model, {
    targetFlowId: 'payment',
    readiness,
  }).selected!.projection;
  expect(merged.prefixProgress).toEqual(full.prefixProgress);
  expect(merged.prefixProgress?.compiledCount).toBe(1);
  expect(merged.gapSlots).toEqual(full.gapSlots);
  expect(merged.gapSlots).toContainEqual(
    expect.objectContaining({ kind: 'missing_required_value' }),
  );
  const readinessOf = (scene: (typeof merged.scenes)[number]) => [
    scene.acceptanceStatus,
    scene.gapSlots,
    scene.documentCard.statusLabel,
  ];
  expect(merged.scenes.map(readinessOf)).toEqual(full.scenes.map(readinessOf));
  expect(merged.scenes[1]?.narrative).toBe(projection.scenes[1]?.narrative);
  expect(merged.scenes[1]?.documentCard.submittedFields).toBe(
    projection.scenes[1]?.documentCard.submittedFields,
  );
  expect(
    applyStoryAnalysis(projection, { ...analysis, flowId: 'other-flow' }),
  ).toBe(projection);
});

it('keeps replay values scoped to the exact receipt and object instance, without filling gaps', async () => {
  const model = await fixture('acceptance/procurement');
  const index = createStoryIndex(model);
  const { flow, projection } = index.read('payment');
  const [signing, request, confirmation] = flow.steps;
  const quantity = model.entities
    .find(({ id }) => id === request!.entityId)!
    .attributes!.find(({ name }) => name === 'quantity')!;
  quantity.meaning = '库存按件计量';
  const observation: StoryStateChangeObservation = {
    entityRef: request!.entityId,
    instanceId: 'stock-a',
    field: 'quantity',
    before: 120,
    after: 180,
    source: {
      kind: 'capability-observation',
      stepRef: confirmation!.ref,
      roleRef: 'warehouse',
      operation: 'post_receipt',
      instanceIdOutput: 'stock_id',
      beforeOutput: 'prior_quantity',
      afterOutput: 'next_quantity',
    },
  };
  const evidence: StoryStateChangeObservation[] = [
    observation,
    { ...observation, instanceId: 'stock-b', before: 100, after: 0 },
    { ...observation, instanceId: 'unchanged', after: 120 },
    { ...observation, instanceId: 'missing', before: undefined },
    { ...observation, instanceId: '' },
    {
      ...observation,
      instanceId: 'other-step',
      source: { ...observation.source, stepRef: signing!.ref },
    },
    { ...observation, instanceId: 'conflict' },
    { ...observation, instanceId: 'conflict', after: 160 },
  ];
  const readiness: FlowReadinessInput = {
    ...paymentReadiness,
    steps: [
      {
        stepSequence: 1,
        stepKey: signing!.ref,
        status: 'compiled',
        ownGaps: [],
        stateChanges: [observation],
      },
      {
        stepSequence: 3,
        stepKey: confirmation!.ref,
        status: 'compiled',
        ownGaps: [],
        stateChanges: evidence,
      },
    ],
  };
  const analysis = analyzeStoryFlows(model, [readiness], index).find(
    ({ flowId }) => flowId === flow.flowId,
  )!;
  const { scenes } = applyStoryAnalysis(projection, analysis);
  expect(scenes[0]?.documentCard).not.toHaveProperty('businessChanges');
  expect(scenes[1]?.documentCard).not.toHaveProperty('businessChanges');
  expect(scenes[2]?.documentCard.businessChanges).toMatchObject([
    { instanceId: 'stock-a', before: 120, after: 180 },
    {
      instanceId: 'stock-b',
      before: 100,
      after: 0,
      afterLabel: '0 件',
      unit: '件',
    },
  ]);
});

it('ignores compiler readiness in a readably invalid draft', async () => {
  const model = await fixture('acceptance/procurement');
  model.stories.find(({ id }) => id === 'payment')!.steps[0]!.actorRef =
    '00000000-0000-4000-8000-000000000000';
  const index = createStoryIndex(model);
  const { projection } = index.read('payment');
  expect(projection.scenes[0]?.documentCard.referenceCode).toBe(
    'agreement-001',
  );
  const analysis = analyzeStoryFlows(model, [paymentReadiness], index).find(
    ({ flowId }) => flowId === 'payment',
  )!;
  const legacyDraft = projectModelStories(model, { targetFlowId: 'payment' })
    .selected!.projection;
  expect(analysis.prefixProgress).toEqual(legacyDraft.prefixProgress);
  expect(analysis.gapSlots).toEqual(legacyDraft.gapSlots);
  expect(
    analysis.steps.map(({ acceptanceStatus }) => acceptanceStatus),
  ).toEqual([undefined, undefined, undefined]);
  expect(applyStoryAnalysis(projection, analysis).scenes[0]).not.toHaveProperty(
    'acceptanceStatus',
  );
});

it('adds a compiled receipt equation using the same formatted operands as the full story', async () => {
  const model = await fixture('regression/commodity-rfp');
  const index = createStoryIndex(model);
  const { flow, projection } = index.read('direct-order');
  const readiness: FlowReadinessInput[] = [
    {
      storyId: flow.flowId,
      compiledPrefixLength: flow.steps.length,
      modelingReadyPrefixLength: flow.steps.length,
      steps: flow.steps.map(({ sequence }) => ({
        stepSequence: sequence,
        status: 'compiled',
        ownGaps: [],
      })),
    },
  ];
  const rawCard = projection.scenes[0]!.documentCard;
  expect(rawCard).not.toHaveProperty('calculation');
  const analysis = analyzeStoryFlows(model, readiness, index).find(
    ({ flowId }) => flowId === flow.flowId,
  )!;
  const merged = applyStoryAnalysis(projection, analysis);
  const full = projectModelStories(model, {
    targetFlowId: flow.flowId,
    readiness,
  }).selected!.projection;
  expect(full.scenes[0]?.documentCard.calculation).toMatch(
    /3 件 × .*15.* = .*45/u,
  );
  expect(merged.scenes[0]?.documentCard).toEqual(full.scenes[0]?.documentCard);
  expect(merged.scenes[0]?.documentCard.systemFields).toBe(
    rawCard.systemFields,
  );
});

it('keeps structural previews selectable without inventing authored readiness', () => {
  const model = createProcurementModel();
  const index = createStoryIndex(model);
  const structural = index.flows.find(({ source }) => source === 'structural')!;
  const { projection } = index.read(structural.flowId);
  const analysis = analyzeStoryFlows(model, [paymentReadiness], index).find(
    ({ flowId }) => flowId === structural.flowId,
  )!;
  const merged = applyStoryAnalysis(projection, analysis);
  const full = projectModelStories(model, { targetFlowId: structural.flowId })
    .selected!.projection;
  expect(merged.prefixProgress).toEqual(full.prefixProgress);
  expect(merged.gapSlots).toEqual(full.gapSlots);
  expect(merged.scenes[0]?.documentCard.statusLabel).toBe('仅预览');
  expect(
    analysis.steps.every((step) => !Object.hasOwn(step, 'acceptanceStatus')),
  ).toBe(true);
});
