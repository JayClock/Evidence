import { describe, expect, it, vi } from 'vitest';
import {
  createEmptyDomainModel,
  DomainIdSchema,
  DomainModelDocumentSchema,
  EntityIdSchema,
  type JsonPatchOperation,
} from '@evidence-poc/evidence-schema';
import { createModelSession } from './createModelSession.js';
import {
  RAW_PATCH_OPERATOR,
  prepareCommittedTransaction,
} from './transactions.js';
import type { OperatorCommand } from '../operators/registry.js';
import { createProcurementModel } from '../testing/modelFixture.js';
import { modelSourcePaths } from '../adapters/modelSourceFiles.js';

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
        patches: [{ op: 'test', path: '', value: baseline }],
      } as const;
      const committed = prepareCommittedTransaction(baseline, request, source);
      expect(
        committed.transaction?.createdEntities.map(({ key }) => key),
      ).toEqual(['party.a', 'party.b']);
      expect(() =>
        prepareCommittedTransaction(committed.document, request, source),
      ).toThrow('基线已过期');
      expect(() =>
        prepareCommittedTransaction(
          baseline,
          {
            ...request,
            command: undefined,
            patches: [
              ...request.patches,
              {
                op: 'add',
                path: '/entities/-',
                value: { ...party('party.fake'), id: first },
              },
            ],
          },
          source,
        ),
      ).toThrow('类型化入参');
    },
  );

  it.each<JsonPatchOperation[]>([
    [
      {
        op: 'replace',
        path: '/entities',
        value: [{ ...party('party.customer'), id: first }],
      },
    ],
    [{ op: 'replace', path: '/entities/0/key', value: 'party.changed' }],
    [{ op: 'copy', from: '/entities/0', path: '/entities/-' }],
    [
      { op: 'move', from: '/entities/0', path: '/entities/0/attributes' },
      { op: 'remove', path: '/entities/0/attributes' },
    ],
    [{ op: 'remove', path: '/entities/0' }],
  ])(
    'rejects unauthorized changes to the final entity set: %j',
    (...operations) => {
      expect(() =>
        prepareCommittedTransaction(
          model(),
          {
            operator: RAW_PATCH_OPERATOR,
            rationale: 'test commit boundary',
            patches: operations,
          },
          'mcp',
        ),
      ).toThrow();
    },
  );

  it('uses a stable business key rather than UUID order to break file-name ties', () => {
    const paths = modelSourcePaths([
      { ...party('party.a-b'), id: second },
      { ...party('party.a.b'), id: first },
    ]);
    expect(paths.get(second)).toBe('entities/participant-party--a-b.json');
    expect(paths.get(first)).toBe('entities/participant-party--a-b-2.json');
  });
});

describe('raw patch protection for rules and attributes', () => {
  const document = model();
  const run = (patches: JsonPatchOperation[]) =>
    prepareCommittedTransaction(
      document,
      { operator: RAW_PATCH_OPERATOR, rationale: 'metadata', patches },
      'agent',
    );
  it.each<[JsonPatchOperation, string]>([
    [
      { op: 'replace', path: '/rules/0/expression', value: 'true' },
      'update_rule',
    ],
    [
      { op: 'remove', path: '/entities/0/attributes/0/label' },
      'update_attribute',
    ],
    [{ op: 'copy', from: '/rules', path: '/stories' }, 'update_rule'],
    [
      { op: 'move', from: '/entities/0/attributes', path: '/entities/0/notes' },
      'update_attribute',
    ],
    [
      {
        op: 'replace',
        path: '/entities/0',
        value: { ...document.entities[0], attributes: [] },
      },
      'update_attribute',
    ],
    [
      {
        op: 'replace',
        path: '',
        value: {
          ...document,
          entities: [
            { ...document.entities[0], attributes: [] },
            ...document.entities.slice(1),
          ],
        },
      },
      'update_attribute',
    ],
  ])('rejects protected changes atomically', (patch, operator) => {
    expect(() =>
      run([
        { op: 'replace', path: '/entities/0/label', value: '新客户' },
        patch,
      ]),
    ).toThrow(operator);
    expect(document.entities[0]!.label).toBe('客户');
  });
  it('rejects rule changes hidden inside a whole-document replacement', () => {
    const before = createProcurementModel();
    const replacement = structuredClone(before);
    replacement.rules[0]!.expression = 'unknown';
    expect(() =>
      prepareCommittedTransaction(
        before,
        {
          operator: RAW_PATCH_OPERATOR,
          rationale: 'bulk edit',
          patches: [{ op: 'replace', path: '', value: replacement }],
        },
        'mcp',
      ),
    ).toThrow('update_rule');
  });
  it('allows a baseline test and a metadata edit', () => {
    expect(
      run([
        { op: 'test', path: '', value: document },
        { op: 'replace', path: '/entities/0/label', value: '新客户' },
      ]).document.entities[0]!.label,
    ).toBe('新客户');
  });
});
