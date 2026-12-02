import { describe, expect, it } from 'vitest';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
import {
  diffDomainModels,
  executeOperator,
} from '@evidence-poc/evidence-model-core';
import { describeBusinessChanges } from './patchBusinessChanges';

const describeDelta = (
  before: ReturnType<typeof createDesktopFixture>,
  after: ReturnType<typeof createDesktopFixture>,
) => describeBusinessChanges(diffDomainModels(before, after), after);

describe('patch business changes', () => {
  it('reports a link to an existing subject, but not a new name for the same link', () => {
    const before = createDesktopFixture();
    before.entities.push({
      type: 'entity',
      category: 'participant',
      kind: 'thing',
      id: '9d4a111b-128b-52ff-a841-6314c3f7b64b',
      key: 'thing.goods',
      name: 'Purchased Goods',
      label: '采购商品',
      contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
    });
    let after = structuredClone(before);
    after = executeOperator(
      after,
      {
        operator: 'identify_subject_matter',
        input: {
          evidenceRefs: ['6f95bdde-3c9e-530c-a110-0eb3b699638a'],
          subjectMatter: {
            mode: 'reuse',
            ref: '9d4a111b-128b-52ff-a841-6314c3f7b64b',
          },
        },
      },
      { source: 'ui' },
    ).document;
    expect(describeDelta(before, after)).toEqual(['subjectMatter']);
    const renamed = structuredClone(after);
    renamed.relationships.find(
      ({ targetRef }) => targetRef === '9d4a111b-128b-52ff-a841-6314c3f7b64b',
    )!.label = '标的说明';
    expect(describeDelta(after, renamed)).toEqual([]);
  });

  it('distinguishes an explicit remedy endpoint from an untyped escalation', () => {
    const initial = createDesktopFixture();
    let typed = structuredClone(initial);
    typed = executeOperator(
      typed,
      {
        operator: 'record_breach_outcome',
        input: {
          requestRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
          condition: '争议经协商未解决',
          outcome: {
            kind: 'terminal_escalation',
            remedyKind: 'arbitration',
            handoff: {
              key: 'evidence.handoff',
              name: 'Arbitration Referral',
              label: '移交仲裁',
            },
          },
        },
      },
      { source: 'ui' },
    ).document;
    const untyped = structuredClone(typed);
    delete untyped.relationships.find(
      ({ flowKind }) => flowKind === 'escalation',
    )!.terminalRemedyKind;
    expect(describeDelta(initial, untyped)).toEqual(['escalation']);
    expect(describeDelta(untyped, typed)).toEqual(['terminalRemedy']);
  });
});
