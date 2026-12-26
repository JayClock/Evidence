import { describe, expect, it } from 'vitest';
import { createEmptyDomainModel, type Assumption } from '@evidence/schema';
import {
  parseModelSourceFiles,
  serializeDomainModel,
} from '@evidence/model-core';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import { executeOperator } from './execute.js';
import { resolveEntityInDraft } from '../mutations/resolveRef.js';
import { applyModelPatches } from '../session/jsonPatches.js';

describe('batch model commands', () => {
  it('normalizes role keys and replaces only the cast in a cast-only upsert', () => {
    const document = createProcurementModel();
    const story = createPaymentStory();
    const roleRef = story.steps[0]!.actorRef;
    const saved = executeOperator(document, {
      operator: 'upsert_stories',
      input: {
        stories: [
          {
            kind: 'fulfillment',
            story: {
              ...story,
              cast: [{ roleRef: 'role.buyer', name: ' 小林 ' }],
            },
          },
          {
            kind: 'fulfillment',
            story: {
              ...story,
              id: 'consumer',
              prerequisites: [{ storyId: story.id, alias: 'first' }],
            },
          },
        ],
        journeys: [
          {
            type: 'journey',
            id: 'replay',
            title: '重演',
            rootStoryId: 'consumer',
            roleBindings: [],
            prerequisiteBindings: [
              {
                targetRef: 'first',
                instanceOverrides: {
                  cast: [{ roleRef: 'role.buyer', name: '小周' }],
                },
              },
            ],
          },
        ],
      },
    }).document;
    const reloaded = parseModelSourceFiles(serializeDomainModel(saved), {
      validate: true,
    });
    expect(reloaded.issues).toEqual([]);
    const persistedStory = reloaded.document.stories.find(
      ({ id }) => id === story.id,
    );
    expect(persistedStory?.cast).toEqual([{ roleRef, name: '小林' }]);
    const [persistedJourney] = reloaded.document.journeys;
    expect(
      persistedJourney?.prerequisiteBindings[0]?.instanceOverrides?.cast,
    ).toEqual([{ roleRef, name: '小周' }]);
    const edited = executeOperator(saved, {
      operator: 'upsert_stories',
      input: {
        stories: [{ kind: 'fulfillment', storyId: story.id, cast: [] }],
      },
    }).document;
    expect(edited.stories[0]).toEqual({ ...saved.stories[0], cast: [] });
  });

  it('rejects unknown, duplicate, non-role, and unused cast refs', () => {
    const document = createProcurementModel();
    const story = createPaymentStory();
    const roleRef = story.steps[0]!.actorRef;
    const save = (cast: NonNullable<typeof story.cast>) =>
      executeOperator(document, {
        operator: 'upsert_stories',
        input: {
          stories: [{ kind: 'fulfillment', story: { ...story, cast } }],
        },
      });
    expect(() => save([{ roleRef: 'role.missing', name: '小林' }])).toThrow(
      'role.missing',
    );
    expect(() =>
      save([
        { roleRef, name: '小林' },
        { roleRef: 'role.buyer', name: '小周' },
      ]),
    ).toThrow('duplicate cast binding');
    expect(() =>
      save([{ roleRef: story.primaryContextRef, name: '小林' }]),
    ).toThrow('expected a role');
    expect(() =>
      save([{ roleRef: 'role.catalogue-item', name: '小林' }]),
    ).toThrow('must act or receive');
    expect(document.stories).toEqual([]);
  });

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

  it('preserves HTTP assertions across narration edits, replacements and undo', () => {
    const document = createProcurementModel();
    const story = createPaymentStory();
    const sign = story.steps[0]!;
    sign.expect = { '$.total_minor_units': 200 };
    const saved = executeOperator(document, {
      operator: 'upsert_stories',
      input: { stories: [{ kind: 'fulfillment', story }] },
    }).document;
    const edit = (
      model: typeof document,
      patch: { expect?: Record<string, unknown>; narration?: string },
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
    expect(updated.stories[0]!.steps[0]!.expect).toEqual(sign.expect);
    const replacement = { '$.quantity': 2 };
    const changed = edit(updated, { expect: replacement });
    expect(changed.document.stories[0]!.steps[0]!.expect).toEqual(replacement);
    expect(applyModelPatches(changed.document, changed.inversePatches)).toEqual(
      updated,
    );
  });

  it('protects target actors and sample fields used by story steps', () => {
    const document = createProcurementModel();
    const story = createPaymentStory();
    const sign = story.steps[0]!;
    const buyer = document.entities.find(({ id }) => id === sign.actorRef)!;
    const auditor = {
      ...buyer,
      id: '177da39a-0b05-4a2f-a60d-7295733618bd',
      key: 'role.auditor',
      name: 'Auditor',
      label: '审计员',
    };
    document.entities.push(auditor);
    sign.targetActorRef = auditor.id;
    document.stories.push(story);
    const original = structuredClone(document);
    expect(() =>
      executeOperator(document, {
        operator: 'delete_entities',
        input: { entityRefs: [auditor.key], cascade: true },
      }),
    ).toThrow(expect.objectContaining({ code: 'entity.referenced' }));
    for (const attributes of [
      { remove: ['quantity'], cascade: true },
      {
        upsert: [
          { attributeName: 'quantity', patch: { name: 'contract_quantity' } },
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
