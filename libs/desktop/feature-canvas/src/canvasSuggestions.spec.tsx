import { expect, it } from 'vitest';
import { createDomainGraph, projectStoryFacts } from '@evidence/model-core';
import { createEmptyDomainModel, type EvidenceStage } from '@evidence/schema';
import {
  createDesktopStoryFixture,
  storyFlow,
} from '@evidence/desktop-testing/story';
import { canvasSuggestionsFor } from './canvasSuggestions';

it('adds one canvas-scoped variation suggestion to business stories with steps', () => {
  const model = createDesktopStoryFixture();
  const graph = createDomainGraph(model);
  const story = projectStoryFacts(storyFlow(), model);
  const focus = {
    kind: 'entities',
    nodeIds: [story.scenes[0]!.activity.workObject.entityId],
  } as const;
  const suggestions = canvasSuggestionsFor(graph, focus, false, story);
  expect(suggestions).toEqual([
    ...canvasSuggestionsFor(graph, focus, false),
    expect.objectContaining({
      title: '探索第二例子',
      focus: { kind: 'canvas' },
    }),
  ]);
  for (const [engineering, projection] of [
    [true, story],
    [false, { ...story, scenes: [] }],
    [false, { ...story, source: 'structural' }],
  ] as const) {
    expect(
      canvasSuggestionsFor(graph, focus, engineering, projection),
    ).not.toContainEqual(expect.objectContaining({ title: '探索第二例子' }));
  }
});

it.each([
  ['pre_contract', undefined, false],
  ['domain', undefined, false],
  [undefined, undefined, false],
  [undefined, 'fulfillment', true],
  ['contract', undefined, true],
] as const)(
  'offers a fulfillment split for supporting evidence with context %s and stage %s: %s',
  (owner, stage: EvidenceStage | undefined, eligible) => {
    const document = createEmptyDomainModel();
    if (owner)
      document.entities.push({
        type: 'entity',
        category: 'context',
        kind: owner,
        id: 'context',
        key: 'context',
        name: 'Context',
        label: '上下文',
      });
    const id = 'attachment';
    document.entities.push({
      type: 'entity',
      category: 'evidence',
      kind: 'other_evidence',
      id,
      key: id,
      name: 'Attachment',
      label: '附件',
      stage,
      contextRef: 'context',
    });
    if (!owner) Reflect.deleteProperty(document.entities.at(-1)!, 'contextRef');
    const suggestions = canvasSuggestionsFor(
      createDomainGraph(document),
      { kind: 'entities', nodeIds: [id] },
      false,
    );
    expect(suggestions.map(({ title }) => title)).toEqual([
      eligible ? '拆分为履约对' : '澄清权责与时限',
    ]);
  },
);
