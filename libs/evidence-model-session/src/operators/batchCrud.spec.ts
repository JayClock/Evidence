import { describe, expect, it } from 'vitest';
import {
  createEmptyDomainModel,
  type Assumption,
  type StoryObservation,
} from '@evidence/schema';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import { executeOperator } from './execute.js';
import { resolveEntityInDraft } from '../mutations/resolveRef.js';
import { applyModelPatches } from '../session/jsonPatches.js';

describe('batch model commands', () => {
  it('validates mutual story and assumption references against the complete batch', () => {
    const document = createProcurementModel();
    const original = structuredClone(document);
    const story = createPaymentStory();
    const alternate = { ...story, id: 'alternate' };
    const assumption: Assumption = {
      type: 'assumption',
      id: 'contract-version',
      category: 'variation_point',
      status: 'ai_assumed',
      impact: 'high',
      summary: '合同版本',
      rationale: '付款期限取决于签署的版本',
      currentChoice: '基础版',
      alternatives: [
        { id: 'extended', label: '扩展版', businessEffect: '延长付款期限' },
      ],
      targetRefs: [
        { storyId: story.id, stepId: 'sign' },
        { storyId: alternate.id, stepId: 'sign' },
      ],
    };
    const save = (assumptionRefs: string[]) =>
      executeOperator(document, {
        operator: 'upsert_stories',
        input: {
          stories: [
            { kind: 'fulfillment', story: { ...story, assumptionRefs } },
            {
              kind: 'fulfillment',
              story: { ...alternate, assumptionRefs: [assumption.id] },
            },
          ],
          assumptions: [assumption],
        },
      });

    expect(() => save(['missing'])).toThrow(
      "Invalid review reference 'missing'",
    );
    expect(() => save([assumption.id, assumption.id])).toThrow(
      'stories[0].assumptionRefs[1]',
    );
    expect(document).toEqual(original);

    const transaction = save([assumption.id]);
    expect(transaction.document.stories.map((s) => s.assumptionRefs)).toEqual([
      [assumption.id],
      [assumption.id],
    ]);
    expect(transaction.document.assumptions).toEqual([assumption]);
    expect(
      applyModelPatches(transaction.document, transaction.inversePatches),
    ).toEqual(document);
  });

  it('resolves observation roles and preserves observations across step edits and undo', () => {
    const document = createProcurementModel();
    const story = createPaymentStory();
    const sign = story.steps[0]!;
    const visible: StoryObservation = {
      id: 'signing-time',
      observerRef: 'role.buyer',
      trigger: 'after-action',
      requirement: 'visible',
      field: 'signed_at',
    };
    sign.observations = [visible];
    const saved = executeOperator(document, {
      operator: 'upsert_stories',
      input: { stories: [{ kind: 'fulfillment', story }] },
    }).document;
    const observation = { ...visible, observerRef: sign.actorRef };
    expect(saved.stories[0]!.steps[0]!.observations).toEqual([observation]);

    const edit = (
      model: typeof document,
      patch: { observations?: StoryObservation[]; narration?: string },
    ) =>
      executeOperator(model, {
        operator: 'upsert_stories',
        input: {
          stories: [
            {
              kind: 'fulfillment',
              storyId: story.id,
              steps: { upsert: [{ id: sign.id, ...patch }] },
            },
          ],
        },
      });
    const updated = edit(saved, { narration: '买方签署采购协议。' }).document;
    expect(updated.stories[0]!.steps[0]!.observations).toEqual([observation]);
    expect(() =>
      edit(updated, {
        observations: [{ ...visible, field: 'not_a_signing_field' }],
      }),
    ).toThrow('stories[0].steps[0].observations[0].field');
    const cleared = edit(updated, { observations: [] });
    expect(cleared.document.stories[0]!.steps[0]!.observations).toEqual([]);
    expect(applyModelPatches(cleared.document, cleared.inversePatches)).toEqual(
      updated,
    );
  });

  it('blocks removal of observer roles and removal or renaming of observed fields', () => {
    const document = createProcurementModel();
    const story = createPaymentStory();
    const sign = story.steps[0]!;
    const buyer = document.entities.find(({ id }) => id === sign.actorRef)!;
    const observer = {
      ...buyer,
      id: '177da39a-0b05-4a2f-a60d-7295733618bd',
      key: 'role.auditor',
      name: 'Auditor',
      label: '审计员',
    };
    document.entities.push(observer);
    sign.observations = [
      {
        id: 'signing-time',
        observerRef: observer.id,
        trigger: 'after-action',
        requirement: 'visible',
        field: 'signed_at',
      },
    ];
    document.stories.push(story);
    const original = structuredClone(document);
    expect(() =>
      executeOperator(document, {
        operator: 'delete_entities',
        input: { entityRefs: [observer.key], cascade: true },
      }),
    ).toThrow(expect.objectContaining({ code: 'entity.referenced' }));
    for (const attributes of [
      { remove: ['signed_at'], cascade: true },
      {
        upsert: [
          { attributeName: 'signed_at', patch: { name: 'contract_signed_at' } },
        ],
      },
    ])
      expect(() =>
        executeOperator(document, {
          operator: 'upsert_entities',
          input: { entities: [{ ref: sign.workObjectRef, attributes }] },
        }),
      ).toThrow(expect.objectContaining({ code: 'attribute.referenced' }));
    expect(document).toEqual(original);
  });

  it('resolves keys and UUIDs and rolls back a rejected batch', () => {
    const document = createProcurementModel();
    const [entity] = document.entities;
    expect(resolveEntityInDraft(document, entity!.key)).toBe(
      resolveEntityInDraft(document, entity!.id),
    );
    expect(() =>
      resolveEntityInDraft(document, entity!.key, 'proposal'),
    ).toThrow(expect.objectContaining({ code: 'entity.shape' }));
    const original = structuredClone(document);
    expect(() =>
      executeOperator(document, {
        operator: 'upsert_entities',
        input: {
          entities: [
            { ref: entity!.key, label: '新名称' },
            { ref: 'missing', label: '找不到对象' },
          ],
        },
      }),
    ).toThrow();
    expect(document).toEqual(original);
    const transaction = executeOperator(document, {
      operator: 'upsert_entities',
      input: { entities: [{ ref: entity!.key, label: '新名称' }] },
    });
    expect(transaction.rationale).toBe('重命名「新名称」');
    expect(
      applyModelPatches(transaction.document, transaction.inversePatches),
    ).toEqual(document);
  });

  it('creates a domain aggregate and saves only UUID references', () => {
    const { document } = executeOperator(createEmptyDomainModel(), {
      operator: 'upsert_entities',
      input: {
        entities: [
          {
            key: 'thing.room',
            label: '房间',
            category: 'participant',
            kind: 'thing',
            contextRef: 'context.rooms',
          },
          {
            key: 'context.rooms',
            label: '房屋档案',
            category: 'context',
            kind: 'domain',
            rootRefs: ['thing.room'],
          },
        ],
      },
    });
    const domain = resolveEntityInDraft(document, 'context.rooms');
    const room = resolveEntityInDraft(document, 'thing.room');
    expect(domain).toHaveProperty('rootRefs', [room.id]);
    expect(room).toHaveProperty('contextRef', domain.id);
  });
});
