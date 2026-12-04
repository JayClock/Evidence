import { expect, it } from 'vitest';
import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import {
  createEmptyDomainModel,
  type EvidenceStage,
} from '@evidence-poc/evidence-schema';
import { canvasSuggestionsFor } from './CanvasIntentBar';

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
      contextRef: owner && 'context',
    });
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
