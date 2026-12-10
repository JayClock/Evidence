import { expect, it } from 'vitest';
import { createAcceptanceModel } from '@evidence/api/testing';
import { projectAcceptanceTests } from './projectSuite.js';

it('exports only the contiguous prefix, then advances past a waiting step when the frontier is filled', () => {
  const model = createAcceptanceModel();
  const story = model.stories[0]!;
  const [signed, , frontier] = story.steps;
  story.steps.push({
    ...signed!,
    id: 'signed-again',
    sequence: 4,
    values: { ...signed!.values, id: 'second-contract' },
  });
  const clock = frontier!.asOf;
  delete frontier!.asOf;
  const partial = projectAcceptanceTests(model, undefined, story.id);
  expect(partial.partialStories[0]).toMatchObject({
    compiledPrefixLength: 2,
    frontierStepSequence: 3,
  });
  expect(partial.storyReadiness[0]?.steps.map(({ status }) => status)).toEqual([
    'compiled',
    'compiled',
    'frontier',
    'waiting_upstream',
  ]);
  expect(partial.storyReadiness[0]?.steps[3]?.ownGaps).toEqual([]);
  expect(
    partial.flows[0]?.steps.some(
      ({ ref }) => ref.includes('confirmed') || ref.includes('signed-again'),
    ),
  ).toBe(false);
  frontier!.asOf = clock;
  expect(
    projectAcceptanceTests(model, undefined, story.id).storyReadiness[0],
  ).toMatchObject({ fullyReady: true, compiledPrefixLength: 4 });
});

it('retains a waiting step’s own input gaps without attempting to publish it', () => {
  const model = createAcceptanceModel();
  const story = model.stories[0]!;
  delete story.steps[0]!.asOf;
  delete story.steps[1]!.values.quantity;
  const result = projectAcceptanceTests(model, undefined, story.id);
  expect(result.flows).toEqual([]);
  expect(result.storyReadiness[0]?.steps[1]).toMatchObject({
    status: 'waiting_upstream',
    ownGaps: expect.arrayContaining([
      expect.objectContaining({
        kind: 'missing_required_input',
        fieldName: 'quantity',
      }),
    ]),
  });
});

it('keeps zero-prefix and partial stories from blocking independent ready stories', () => {
  const model = createAcceptanceModel();
  const ready = model.stories[0]!;
  model.stories.push(
    {
      ...structuredClone(ready),
      id: 'partial',
      steps: [ready.steps[0]!, { ...ready.steps[1]!, asOf: undefined }],
    },
    {
      ...structuredClone(ready),
      id: 'early',
      steps: [{ ...ready.steps[0]!, asOf: undefined }, ...ready.steps.slice(1)],
    },
  );
  const projection = projectAcceptanceTests(model);
  expect(projection.incompleteStories[0]).toMatchObject({
    storyId: 'early',
    compiledPrefixLength: 0,
    frontierStepSequence: 1,
  });
  expect(projection.partialStories[0]).toMatchObject({
    storyId: 'partial',
    compiledPrefixLength: 1,
    frontierStepSequence: 2,
  });
  expect(
    projection.flows
      .filter(({ origin }) => origin === 'authored')
      .map(({ id }) => id)
      .sort(),
  ).toEqual(['partial', ready.id].sort());
});
