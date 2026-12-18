import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { createDomainGraph } from '@evidence/model-core';
import {
  createCatalogModel,
  createProcurementModel,
} from '@evidence/model-core/testing';
import { applyModelPatches } from '../session/jsonPatches.js';
import { executeOperator } from './execute.js';
import {
  MODEL_OPERATORS,
  MODEL_OPERATOR_NAMES,
  type OperatorCommand,
} from './registry.js';
import {
  createEmptyDomainModel,
  type DomainModelDocument,
} from '@evidence/schema';

describe('atomic model operator registry', () => {
  it('assigns each named operator a strict object schema', () => {
    expect(Object.keys(MODEL_OPERATORS)).toEqual(
      Object.values(MODEL_OPERATORS).map(({ name }) => name),
    );
    expect(MODEL_OPERATOR_NAMES).toEqual(Object.keys(MODEL_OPERATORS));
    for (const def of Object.values(MODEL_OPERATORS)) {
      expect(def.label).not.toBe('');
      expect(def.description).not.toBe('');
      expect(def.inputSchema.safeParse({ unknown: true }).success).toBe(false);
    }
  });

  it('rejects unknown command names before inspecting their input', () => {
    const document = createProcurementModel();
    expect(() =>
      executeOperator(document, {
        operator: 'constructor',
        input: {},
      } as unknown as OperatorCommand),
    ).toThrow(expect.objectContaining({ code: 'operator.unknown' }));
  });

  it('validates command input, runs guards and materializes a reversible RFC 6902 transaction', () => {
    const document = createProcurementModel();
    const input = {
      entityId: '186b3e07-8be8-5cea-ad93-f899c416d066',
    } as const;
    const execute = (value: string, entityId: string = input.entityId) =>
      executeOperator(document, {
        operator: 'upsert_entities',
        input: { entities: [{ ref: entityId, label: value }] },
      });
    expect(() =>
      executeOperator(document, {
        operator: 'upsert_entities',
        input: { entities: [{ ref: input.entityId, category: 'participant' }] },
      }),
    ).toThrow(expect.objectContaining({ code: 'entity.shape' }));
    expect(() => execute('   ')).toThrow(ZodError);
    expect(() =>
      execute('请付款', '01000014-0000-5000-8000-000000000000'),
    ).toThrow(expect.objectContaining({ code: 'entity.notFound' }));
    const result = execute('  请付款  ');
    expect(result).toMatchObject({
      operator: 'upsert_entities',
      affectedIds: ['186b3e07-8be8-5cea-ad93-f899c416d066'],
      createdIds: [],
    });
    expect(result.patches).toEqual([
      {
        op: 'replace',
        path: `/entities/${document.entities.findIndex(({ id }) => id === input.entityId)}/label`,
        value: '请付款',
      },
    ]);
    expect(applyModelPatches(document, result.patches)).toEqual(
      result.document,
    );
    expect(applyModelPatches(result.document, result.inversePatches)).toEqual(
      document,
    );
  });
});

it.each([
  'request.',
  'unknown_alias',
  '1',
  'request.expired_at',
  'request.requested_minor_units && true',
])('rejects invalid CEL on create and update: %s', (expression) => {
  const model = createProcurementModel();
  const rule = model.rules[0]!;
  for (const command of [
    {
      operator: 'mutate_rules',
      input: { upsert: [{ rule: { ...rule, id: 'rule.new', expression } }] },
    },
    {
      operator: 'mutate_rules',
      input: { upsert: [{ ruleId: rule.id, patch: { expression } }] },
    },
  ] satisfies OperatorCommand[]) {
    expect(() => executeOperator(model, command)).toThrow(
      expect.objectContaining({ code: 'rule.celInvalid' }),
    );
  }
});

it('accepts a domain write counterexample through the batch operator', () => {
  const model = createCatalogModel();
  const example = {
    id: 'early',
    title: '缺少章节',
    storyId: 'publish',
    atStepId: 'new',
    inputs: { status: 'published' },
  };
  const result = executeOperator(model, {
    operator: 'mutate_rules',
    input: {
      upsert: [
        { ruleId: 'has-content', patch: { counterexamples: [example] } },
      ],
    },
  });
  expect(
    result.document.rules.find(({ id }) => id === 'has-content')
      ?.counterexamples,
  ).toEqual([example]);
  expectReplay(model, result);
});

it('creates a derivation and its target binding in one reversible transaction', () => {
  const model = createProcurementModel();
  const rule = model.rules.find((r) => r.kind === 'derivation')!;
  const target = { ...rule.target!, attribute: 'quantity' };
  const result = executeOperator(model, {
    operator: 'mutate_rules',
    input: {
      upsert: [
        {
          rule: { ...rule, id: 'rule.quantity', expression: '1', target },
        },
      ],
    },
  });
  const entity = result.document.entities.find(
    (e) => e.id === target.entityRef,
  )!;
  expect(
    entity.attributes!.find((a) => a.name === target.attribute)
      ?.derivedByRuleRef,
  ).toBe('rule.quantity');
  expect(applyModelPatches(result.document, result.inversePatches)).toEqual(
    model,
  );
});

it('rolls back field changes that would invalidate an existing expression', () => {
  const model = createProcurementModel();
  const input = {
    entityId: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
    attributeName: 'quantity',
  };
  for (const attributes of [
    { remove: [input.attributeName] },
    {
      upsert: [
        {
          attributeName: input.attributeName,
          patch: { valueType: 'bool' as const },
        },
      ],
    },
  ]) {
    const command = {
      operator: 'upsert_entities',
      input: { entities: [{ ref: input.entityId, attributes }] },
    } satisfies OperatorCommand;
    expect(() => executeOperator(model, command)).toThrow(
      expect.objectContaining({ code: 'rule.celInvalid' }),
    );
  }
  expect(
    model.entities.find((e) => e.id === input.entityId)?.attributes,
  ).toContainEqual(
    expect.objectContaining({ name: 'quantity', valueType: 'int' }),
  );
});

function expectReplay(
  baseline: DomainModelDocument,
  result: ReturnType<typeof executeOperator>,
) {
  expect(applyModelPatches(baseline, result.patches)).toEqual(result.document);
  expect(applyModelPatches(result.document, result.inversePatches)).toEqual(
    baseline,
  );
}

const slipId = 'bf5e7bcd-5fd6-53e1-af74-aacade851f6a';

it('updates entity metadata, clears optional fields, and rechecks placement on stage edits', () => {
  const model = createProcurementModel();
  const edit = executeOperator(model, {
    operator: 'upsert_entities',
    input: {
      entities: [
        {
          ref: slipId,
          ...{
            notes: 'Reviewed',
            aliases: ['Slip'],
          },
        },
      ],
    },
  });
  expect(edit.document.entities.find(({ id }) => id === slipId)).toMatchObject({
    notes: 'Reviewed',
    aliases: ['Slip'],
  });
  const clear = executeOperator(edit.document, {
    operator: 'upsert_entities',
    input: {
      entities: [
        { ref: slipId, ...{ notes: null, aliases: null, stage: null } },
      ],
    },
  });
  const entity = clear.document.entities.find(({ id }) => id === slipId);
  for (const field of ['notes', 'aliases', 'stage'])
    expect(entity).not.toHaveProperty(field);
  expectReplay(model, edit);
  expectReplay(edit.document, clear);
  expect(() =>
    executeOperator(model, {
      operator: 'upsert_entities',
      input: { entities: [{ ref: slipId, ...{ stage: 'rfp' } }] },
    }),
  ).toThrow(expect.objectContaining({ code: 'entity.shape' }));
  expect(() =>
    executeOperator(model, {
      operator: 'upsert_entities',
      input: {
        entities: [
          {
            ref: model.manifest.entryContextRefs[0]!,
            ...{ entryPlacement: null },
          },
        ],
      },
    }),
  ).toThrow(expect.objectContaining({ code: 'entity.shape' }));
});

it.each([
  'id',
  'key',
  'type',
  'category',
  'kind',
  'attributes',
  'capabilities',
  'rootRefs',
])('does not accept %s in upsert_entities', (field) => {
  expect(() =>
    executeOperator(createProcurementModel(), {
      operator: 'upsert_entities',
      input: {
        entities: [{ ref: slipId, ...{ notes: 'Allowed', [field]: null } }],
      },
    }),
  ).toThrow(ZodError);
});

it('upserts by endpoints and checks endpoint constraints', () => {
  const model = createProcurementModel();
  const source = model.relationships.find(
    ({ id }) => id === 'relation.slip-references-request',
  )!;
  const input = {
    kind: 'references' as const,
    sourceRef: source.sourceRef,
    targetRef: source.targetRef,
    label: 'Supporting record',
  };
  const first = executeOperator(model, {
    operator: 'upsert_relationships',
    input: { relationships: [input] },
  });
  const second = executeOperator(first.document, {
    operator: 'upsert_relationships',
    input: { relationships: [input] },
  });
  expect(first.createdIds).toEqual([]);
  expect(second.document).toBe(first.document);
  expect(
    first.document.relationships.find(({ id }) => id === source.id),
  ).toMatchObject(input);
  expectReplay(model, first);
  expectReplay(first.document, second);
  expect(() =>
    executeOperator(model, {
      operator: 'upsert_relationships',
      input: { relationships: [{ ...input, targetRef: input.sourceRef }] },
    }),
  ).toThrow(expect.objectContaining({ code: 'relationship.self' }));
});

it('changes relationship flow, remedy and notes together and clears them on return to primary', () => {
  const model = createProcurementModel();
  const relationshipId = 'relation.slip-references-request';
  const escalation = {
    relationshipId,
    flowKind: 'escalation',
    terminalRemedyKind: 'arbitration',
    notes: 'Hand off to arbitration',
  } as const;
  const change = executeOperator(model, {
    operator: 'upsert_relationships',
    input: { relationships: [escalation] },
  });
  expect(
    change.document.relationships.find(({ id }) => id === relationshipId),
  ).toMatchObject({
    flowKind: 'escalation',
    terminalRemedyKind: 'arbitration',
    notes: escalation.notes,
  });
  const clearedRemedy = executeOperator(change.document, {
    operator: 'upsert_relationships',
    input: {
      relationships: [
        { relationshipId, flowKind: 'escalation', terminalRemedyKind: null },
      ],
    },
  });
  const retained = clearedRemedy.document.relationships.find(
    ({ id }) => id === relationshipId,
  );
  expect(retained).toMatchObject({ notes: escalation.notes });
  expect(retained).not.toHaveProperty('terminalRemedyKind');
  const reverted = executeOperator(change.document, {
    operator: 'upsert_relationships',
    input: {
      relationships: [{ relationshipId, flowKind: 'primary', notes: null }],
    },
  });
  expect(reverted.document).toEqual(model);
  expectReplay(model, change);
  expectReplay(change.document, reverted);
  expect(() =>
    executeOperator(model, {
      operator: 'upsert_relationships',
      input: { relationships: [{ ...escalation, flowKind: 'primary' }] },
    }),
  ).toThrow(expect.objectContaining({ code: 'relationship.shape' }));
});

it('requires domain roots and accepts only roots in their owning context', () => {
  const model = createProcurementModel();
  const root = model.entities.find(
    (entity) => entity.category === 'participant',
  )!;
  if (root.category !== 'participant')
    throw new Error('Missing participant fixture');
  const setRoots = (
    document: DomainModelDocument,
    contextRef: string,
    rootRefs: string[],
  ) =>
    executeOperator(document, {
      operator: 'upsert_entities',
      input: { entities: [{ ref: contextRef, rootRefs }] },
    });
  expect(() => setRoots(model, root.contextRef, [])).toThrow('根对象');
  const roots = ['e4a0b7ea-fa3d-5340-a4f8-70167c8f9337', root.id];
  const update = setRoots(model, root.contextRef, roots);
  expect(
    update.document.entities.find(({ id }) => id === root.contextRef),
  ).toMatchObject({ rootRefs: roots });
  expectReplay(model, update);
  expect(() => setRoots(model, root.contextRef, [slipId])).toThrow(
    expect.objectContaining({ code: 'context.responsibility' }),
  );
});

it('creates a contract, its owning context and party roles in one transaction', () => {
  const model = createEmptyDomainModel();
  const roles = [
    { key: 'role.seller', name: 'Seller', label: '卖方' },
    { key: 'role.buyer', name: 'Party B', label: '乙方' },
  ];
  const input = {
    contracts: [
      {
        key: 'context.sale',
        name: 'Sale',
        label: '销售',
        roles,
        contractEvidence: { key: 'context.sale.agreement', label: '销售' },
      },
    ],
  };
  const result = executeOperator(model, { operator: 'grow_contract', input });
  const [contextId, firstRole, secondRole, contractId] = result.createdIds;
  const partyRoleIds = [firstRole, secondRole];
  expect(result.document.entities).toMatchObject([
    {
      id: contextId,
      key: 'context.sale',
      kind: 'contract',
      category: 'context',
      rootRefs: [contractId],
    },
    {
      id: partyRoleIds[0],
      ...roles[0],
      kind: 'party',
      contextRef: contextId,
    },
    {
      id: partyRoleIds[1],
      name: 'Party B',
      label: '乙方',
      kind: 'party',
      contextRef: contextId,
    },
    {
      id: contractId,
      key: 'context.sale.agreement',
      contextRef: contextId,
      roleRefs: [...partyRoleIds],
      attributes: [
        { name: 'id', valueType: 'id', required: true },
        { name: 'signed_at', timeRole: 'occurrence' },
      ],
    },
  ]);
  expect(result.createdIds).toEqual([contextId, ...partyRoleIds, contractId]);
  expectReplay(model, result);
  expect(() =>
    executeOperator(result.document, {
      operator: 'grow_contract',
      input,
    }),
  ).toThrow(expect.objectContaining({ code: 'key.duplicate' }));
});

it('groups fulfillment refs by contract even when participant growth creates a domain first', () => {
  const contracts = ['sale', 'delivery'].map((key) => ({
    key,
    label: key,
    roles: [
      { key: key + '.buyer', label: '买方', playedBy: 'buyer' },
      { key: key + '.seller', label: '卖方', playedBy: 'seller' },
    ],
    contractEvidence: { key: key + '.agreement', label: '合同' },
  }));
  const { document, result } = executeOperator(createEmptyDomainModel(), {
    operator: 'grow_contract',
    input: {
      domainParticipants: [
        { key: 'buyer', kind: 'party', label: '买家' },
        { key: 'seller', kind: 'party', label: '卖家' },
      ],
      contracts,
    },
  });
  expect(document.entities[0]).toMatchObject({ kind: 'domain' });
  expect(result.fulfillmentRefs).toEqual([
    {
      contractContextRef: 'sale',
      contractEvidenceRef: 'sale.agreement',
      partyRoleRefs: ['sale.buyer', 'sale.seller'],
    },
    {
      contractContextRef: 'delivery',
      contractEvidenceRef: 'delivery.agreement',
      partyRoleRefs: ['delivery.buyer', 'delivery.seller'],
    },
  ]);
  const { contractContextRef, contractEvidenceRef, partyRoleRefs } =
    result.fulfillmentRefs[1];
  const delivery = executeOperator(document, {
    operator: 'grow_fulfillment',
    input: {
      contractContextRef,
      fulfillmentPairs: [
        {
          request: {
            key: 'request.ship',
            label: '交付请求',
            deadlineMeaning: '合同约定的交付截止时间',
          },
          result: {
            kind: 'confirmation',
            key: 'confirmation.ship',
            label: '交付确认',
            responsibleRoleRef: partyRoleRefs[1],
            tracesTo: [{ targetRef: contractEvidenceRef }],
          },
        },
      ],
    },
  });
  expectReplay(document, delivery);
});

it('records compensation with a confirmation and can attach additional proof', () => {
  const model = createProcurementModel();
  const ref = (key: string) =>
    model.entities.find((item) => item.key === key)!.id;
  const contextRef = ref('context.procurement');
  const original = ref('request.payment');
  const branch = executeOperator(model, {
    operator: 'grow_fulfillment',
    input: {
      contractContextRef: contextRef,
      breachOutcomes: [
        {
          requestRef: original,
          condition: '未按期支付',
          outcome: {
            kind: 'remedy_pair',
            remedyRequest: {
              name: 'Refund Request',
              label: '退款申请',
              responsibleRoleRef: ref('role.buyer'),
              deadlineMeaning: '次日此时前退款',
            },
            remedyConfirmation: {
              key: 'confirmation.refund',
              name: 'Refund Confirmation',
              label: '退款确认',
            },
          },
        },
      ],
    },
  });
  const requestId = branch.createdEntities[0]!.id;
  const edge = branch.document.relationships.find(
    ({ flowKind, sourceRef }) =>
      flowKind === 'breach_compensation' && sourceRef === requestId,
  );
  expect(edge).toMatchObject({ targetRef: original, notes: '未按期支付' });
  expect(branch.result.createdIds).toEqual([
    requestId,
    expect.any(String),
    edge?.id,
  ]);
  expect(branch.createdEntities).toMatchObject([
    { id: requestId },
    { key: 'confirmation.refund' },
  ]);
  expect(branch.document.relationships).toContainEqual(
    expect.objectContaining({
      kind: 'references',
      sourceRef: requestId,
      targetRef: ref('contract.procurement'),
    }),
  );
  expect(branch.document.rules).toHaveLength(model.rules.length + 1);
  expect(branch.document.stories).toEqual(model.stories);
  expectReplay(model, branch);

  const receipt = executeOperator(branch.document, {
    operator: 'upsert_entities',
    input: {
      entities: [
        {
          key: 'evidence.refund-receipt',
          name: 'Refund Receipt',
          label: '退款回执',
          stage: 'fulfillment',
          contextRef,
          responsibleRoleRef: ref('role.seller'),
          category: 'evidence',
          kind: 'other_evidence',
          attributes: {
            upsert: [
              ...[
                {
                  name: 'created_at',
                  timeRole: 'occurrence' as const,
                  label: '退清时间',
                  meaning: '回执记载的退清时间',
                },
              ].map((time) => ({
                ...time,
                valueType: 'timestamp' as const,
                required: true,
                keyData: true,
              })),
            ],
          },
        },
      ],
    },
  });
  const [receiptId] = receipt.createdIds;
  const closed = executeOperator(receipt.document, {
    operator: 'upsert_entities',
    input: {
      entities: [
        {
          ref: receiptId!,
          transform: {
            kind: 'split_to_pair',
            request: { mode: 'reuse', ref: requestId },
          },
        },
      ],
    },
  });
  expect(closed.createdEntities).toEqual([]);
  expect(closed.document.relationships).toContainEqual(edge);
  const pair = createDomainGraph(closed.document).fulfillmentPair(requestId);
  expect(pair?.confirmations).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: receiptId,
        contextRef,
        responsibleRoleRef: ref('role.seller'),
      }),
    ]),
  );
  expect(closed.document.rules).toHaveLength(model.rules.length + 1);
  expectReplay(receipt.document, closed);
});

it('updates and clears root-level metadata without changing manifest identity', () => {
  const model = createProcurementModel();
  const entryContextRefs = [...model.manifest.entryContextRefs].reverse();
  const edit = executeOperator(model, {
    operator: 'update_model_manifest',
    input: {
      entryContextRefs,
      name: 'Renamed',
      description: 'Summary',
      readme: '# Notes',
    },
  });
  expect(edit.document.manifest).toEqual({
    ...model.manifest,
    entryContextRefs,
    name: 'Renamed',
    description: 'Summary',
  });
  expect(edit.document.readme).toBe('# Notes');
  const clear = executeOperator(edit.document, {
    operator: 'update_model_manifest',
    input: { description: null, readme: null },
  });
  expect(clear.document.manifest).not.toHaveProperty('description');
  expect(clear.document).not.toHaveProperty('readme');
  expectReplay(model, edit);
  expectReplay(edit.document, clear);
  for (const refs of [[slipId], [entryContextRefs[0]!, entryContextRefs[0]!]])
    expect(() =>
      executeOperator(model, {
        operator: 'update_model_manifest',
        input: { entryContextRefs: refs },
      }),
    ).toThrow();
});

it('promotes a fact against an existing request and rejects other stages and kinds', () => {
  const model = createProcurementModel();
  const promote = (document: DomainModelDocument, evidenceRef: string) =>
    executeOperator(document, {
      operator: 'upsert_entities',
      input: {
        entities: [
          {
            ref: evidenceRef,
            transform: {
              kind: 'promote_to_confirmation',
              requestRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
            },
          },
        ],
      },
    });
  const result = promote(model, slipId);
  expect(
    result.document.entities.find(({ id }) => id === slipId),
  ).toMatchObject({
    kind: 'fulfillment_confirmation',
    stage: 'fulfillment',
    attributes: expect.arrayContaining([
      expect.objectContaining({ name: 'confirmed_at' }),
    ]),
  });
  expect(result.createdIds).toEqual([]);
  expectReplay(model, result);
  expect(() => promote(result.document, slipId)).toThrow(
    expect.objectContaining({ code: 'entity.shape' }),
  );
  const otherStage = createProcurementModel();
  const slip = otherStage.entities.find(({ id }) => id === slipId);
  if (slip?.category !== 'evidence')
    throw new Error('Missing evidence fixture');
  slip.stage = 'contract';
  expect(() => promote(otherStage, slipId)).toThrow(
    expect.objectContaining({ code: 'entity.shape' }),
  );
});
