import { describe, expect, it } from 'vitest';
import { createEmptyDomainModel } from '@evidence/schema';
import { createProcurementModel } from '@evidence/model-core/testing';
import { executeOperator } from './execute.js';
import { resolveEntityInDraft } from '../mutations/resolveRef.js';
import { applyModelPatches } from '../session/jsonPatches.js';

describe('batch model commands', () => {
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
