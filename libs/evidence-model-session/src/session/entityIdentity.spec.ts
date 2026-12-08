import { describe, expect, it, vi } from 'vitest';
import {
  createEmptyDomainModel,
  DomainIdSchema,
  DomainModelDocumentSchema,
  EntityIdSchema,
} from '@evidence-poc/evidence-schema';
import { createModelSession } from './createModelSession.js';
import {
  prepareCommittedTransaction,
  type ModelPatchRequest,
} from './transactions.js';
import type { OperatorCommand } from '../operators/registry.js';
import { modelSourcePaths } from '@evidence-poc/evidence-model-core';

const existing = '01234567-89ab-5123-89ab-cdef01234567';
const first = '12345678-0000-4000-8000-000000000000';
const second = '23456789-0000-4000-8000-000000000000';
const organization = '62a1309c-adf6-514f-aa2d-63d850d2eb36';
const party = (key: string) => ({
  type: 'entity' as const,
  category: 'participant' as const,
  kind: 'party' as const,
  key,
  name: 'Customer',
  label: '客户',
  contextRef: organization,
});
const model = () => ({
  ...createEmptyDomainModel(),
  entities: [
    { ...party('party.customer'), id: existing },
    {
      type: 'entity' as const,
      category: 'context' as const,
      kind: 'domain' as const,
      id: organization,
      key: 'context.organization',
      name: 'Business Organizations',
      label: '业务主体',
      rootRefs: [existing],
    },
  ],
});

const createCommand = {
  operator: 'create_entities',
  input: { entities: [party('party.a'), party('party.b')] },
} satisfies OperatorCommand;

describe('FM entity identities', () => {
  it('keeps UUID and business-key grammars separate and rejects duplicate ids or keys', () => {
    const document = model();
    expect(DomainModelDocumentSchema.safeParse(document).success).toBe(true);
    expect(
      DomainModelDocumentSchema.safeParse({
        ...document,
        manifest: { ...document.manifest, schemaVersion: '8.0' },
      }).success,
    ).toBe(false);
    expect(DomainIdSchema.safeParse(existing).success).toBe(false);
    for (const invalid of [
      `role.${existing}`,
      existing.toUpperCase(),
      `${existing}\n`,
    ]) {
      expect(EntityIdSchema.safeParse(invalid).success).toBe(false);
    }
    const { key, ...withoutKey } = document.entities[0]!;
    for (const entities of [
      [withoutKey],
      [...document.entities, { ...party(key), id: first }],
      [...document.entities, { ...party('party.other'), id: existing }],
    ]) {
      expect(
        DomainModelDocumentSchema.safeParse({ ...document, entities }).success,
      ).toBe(false);
    }
    expect(() =>
      createModelSession({ document }).dispatch({
        ...createCommand,
        input: {
          entities: [
            { ...party('party.other'), id: first } as typeof withoutKey & {
              key: string;
            },
          ],
        },
      }),
    ).toThrow();
  });

  it('reserves UUIDs across the document and batch; undo and redo preserve the same allocation', () => {
    const random = vi
      .spyOn(globalThis.crypto, 'randomUUID')
      .mockReturnValueOnce(existing)
      .mockReturnValueOnce(first)
      .mockReturnValueOnce(first)
      .mockReturnValueOnce(second);
    try {
      const session = createModelSession({ document: model() });
      expect(() =>
        session.dispatch({
          ...createCommand,
          input: { entities: [party('party.customer')] },
        }),
      ).toThrow('already used');
      const { document, transaction } = session.dispatch(createCommand);
      expect(transaction?.createdEntities).toEqual([
        { id: first, key: 'party.a' },
        { id: second, key: 'party.b' },
      ]);
      expect(transaction?.createdIds).toEqual([first, second]);
      expect(session.undo()).toBe(true);
      expect(session.redo()).toBe(true);
      expect(session.getDocument()).toEqual(document);
      expect(random).toHaveBeenCalledTimes(4);
      session.dispatch({
        operator: 'rename_entity',
        input: { entityId: second, name: 'Retail Buyer' },
      });
      expect(session.getGraph().getEntity(second)?.key).toBe('party.b');
      session.dispatch({
        operator: 'rename_entity',
        input: { entityId: second, key: 'party.buyer' },
      });
      expect(session.getGraph().getEntity(second)?.key).toBe('party.buyer');
      expect(session.getGraph().getEntity('party.buyer')).toBeUndefined();
    } finally {
      random.mockRestore();
    }
  });

  it.each(['agent', 'mcp'] as const)(
    'executes the typed %s request only on its original baseline',
    (source) => {
      const baseline = model();
      const request = {
        operator: createCommand.operator,
        command: createCommand,
        rationale: 'create counterparties',
        baseline: structuredClone(baseline),
      } as const;
      const committed = prepareCommittedTransaction(baseline, request, source);
      expect(
        committed.transaction?.createdEntities.map(({ key }) => key),
      ).toEqual(['party.a', 'party.b']);
      expect(() =>
        prepareCommittedTransaction(committed.document, request, source),
      ).toThrow('基线已过期');
    },
  );

  it('rejects a retired operator, raw patches, missing input and mismatched commands at the host', () => {
    const baseline = model();
    const request = {
      operator: createCommand.operator,
      command: createCommand,
      rationale: 'create counterparties',
      baseline,
    };
    for (const invalid of [
      {
        operator: 'apply_model_patch',
        rationale: 'legacy',
        patches: [{ op: 'replace', path: '/manifest/name', value: 'Edited' }],
      },
      { ...request, patches: [{ op: 'test', path: '', value: baseline }] },
      { ...request, command: undefined },
      { ...request, command: { operator: 'rename_entity', input: {} } },
      { ...request, command: { operator: createCommand.operator } },
      { ...request, rationale: '   ' },
    ])
      expect(() =>
        prepareCommittedTransaction(
          baseline,
          invalid as ModelPatchRequest,
          'mcp',
        ),
      ).toThrow();
    expect(baseline).toEqual(model());
  });

  it('uses a stable business key rather than UUID order to break file-name ties', () => {
    const paths = modelSourcePaths([
      { ...party('party.a-b'), id: second },
      { ...party('party.a.b'), id: first },
    ]);
    expect(paths.get(second)).toBe('entities/participant-party--a-b.json');
    expect(paths.get(first)).toBe('entities/participant-party--a-b-2.json');
  });
});
