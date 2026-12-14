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
        operator: 'rename_entity',
        input: { entityId, label: value },
      });
    expect(() =>
      executeOperator(document, { operator: 'rename_entity', input }),
    ).toThrow(expect.objectContaining({ code: 'entity.shape' }));
    expect(() => execute('   ')).toThrow(ZodError);
    expect(() =>
      execute('请付款', '01000014-0000-5000-8000-000000000000'),
    ).toThrow(expect.objectContaining({ code: 'entity.notFound' }));
    const result = execute('  请付款  ');
    expect(result).toMatchObject({
      operator: 'rename_entity',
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

  it('allocates stable context keys and avoids keys reserved by generated components', () => {
    const document = createProcurementModel();
    document.entities.push(
      {
        type: 'entity',
        category: 'role',
        kind: 'context',
        id: '61f19fc7-93fd-5f3f-a798-970e803cfc60',
        key: 'role.transport',
        contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
        name: 'Transport',
        label: '运输',
      },
      {
        type: 'entity',
        category: 'participant',
        kind: 'party',
        id: '29e1e428-6f27-528b-aae3-1a265da04a74',
        key: 'context.role-transport.party-a',
        contextRef: '2da449be-a588-5bae-a003-e992e75c00de',
        name: 'Existing object',
        label: '既有对象',
      },
    );
    const command = {
      operator: 'expand_context_role',
      input: { contextRoleId: '61f19fc7-93fd-5f3f-a798-970e803cfc60' },
    } as const;
    const first = executeOperator(document, command);
    const second = executeOperator(document, command);
    expect(
      first.createdEntities.find(({ id }) => id === first.result.contextId)
        ?.key,
    ).toBe('context.role-transport-2');
    expect(first.result.contextId).not.toBe(second.result.contextId);
    expect(first.createdEntities.map(({ key }) => key)).toEqual(
      second.createdEntities.map(({ key }) => key),
    );
    expect(first.createdIds).toHaveLength(5);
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
      operator: 'create_rule',
      input: { rule: { ...rule, id: 'rule.new', expression } },
    },
    {
      operator: 'update_rule',
      input: { ruleId: rule.id, patch: { expression } },
    },
  ] as const) {
    expect(() => executeOperator(model, command)).toThrow(
      expect.objectContaining({ code: 'rule.celInvalid' }),
    );
  }
});

it('accepts a domain write counterexample through update_rule', () => {
  const model = createCatalogModel();
  const example = {
    id: 'early',
    title: '缺少章节',
    storyId: 'publish',
    atStepId: 'new',
    inputs: { status: 'published' },
  };
  const result = executeOperator(model, {
    operator: 'update_rule',
    input: { ruleId: 'has-content', patch: { counterexamples: [example] } },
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
    operator: 'create_rule',
    input: {
      rule: { ...rule, id: 'rule.quantity', expression: '1', target },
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
  for (const command of [
    { operator: 'remove_attribute', input },
    {
      operator: 'update_attribute',
      input: { ...input, patch: { valueType: 'bool' } },
    },
  ] as const) {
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
    operator: 'update_entity',
    input: {
      entityId: slipId,
      patch: {
        notes: 'Reviewed',
        aliases: ['Slip'],
      },
    },
  });
  expect(edit.document.entities.find(({ id }) => id === slipId)).toMatchObject({
    notes: 'Reviewed',
    aliases: ['Slip'],
  });
  const clear = executeOperator(edit.document, {
    operator: 'update_entity',
    input: {
      entityId: slipId,
      patch: { notes: null, aliases: null, stage: null },
    },
  });
  const entity = clear.document.entities.find(({ id }) => id === slipId);
  for (const field of ['notes', 'aliases', 'stage'])
    expect(entity).not.toHaveProperty(field);
  expectReplay(model, edit);
  expectReplay(edit.document, clear);
  expect(() =>
    executeOperator(model, {
      operator: 'update_entity',
      input: { entityId: slipId, patch: { stage: 'rfp' } },
    }),
  ).toThrow(expect.objectContaining({ code: 'entity.shape' }));
  expect(() =>
    executeOperator(model, {
      operator: 'update_entity',
      input: {
        entityId: model.manifest.entryContextRefs[0]!,
        patch: { entryPlacement: null },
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
])('does not accept %s in update_entity', (field) => {
  expect(() =>
    executeOperator(createProcurementModel(), {
      operator: 'update_entity',
      input: { entityId: slipId, patch: { notes: 'Allowed', [field]: null } },
    }),
  ).toThrow(ZodError);
});

it('allocates unique relationship IDs and checks endpoint constraints', () => {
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
    operator: 'create_relationship',
    input,
  });
  const second = executeOperator(first.document, {
    operator: 'create_relationship',
    input,
  });
  expect(second.createdIds).toEqual([first.createdIds[0] + '-2']);
  expect(first.document.relationships.at(-1)).toMatchObject(input);
  expectReplay(model, first);
  expectReplay(first.document, second);
  expect(() =>
    executeOperator(model, {
      operator: 'create_relationship',
      input: { ...input, targetRef: input.sourceRef },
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
    operator: 'set_relationship_flow',
    input: escalation,
  });
  expect(
    change.document.relationships.find(({ id }) => id === relationshipId),
  ).toMatchObject({
    flowKind: 'escalation',
    terminalRemedyKind: 'arbitration',
    notes: escalation.notes,
  });
  const clearedRemedy = executeOperator(change.document, {
    operator: 'set_relationship_flow',
    input: { relationshipId, flowKind: 'escalation', terminalRemedyKind: null },
  });
  const retained = clearedRemedy.document.relationships.find(
    ({ id }) => id === relationshipId,
  );
  expect(retained).toMatchObject({ notes: escalation.notes });
  expect(retained).not.toHaveProperty('terminalRemedyKind');
  const reverted = executeOperator(change.document, {
    operator: 'set_relationship_flow',
    input: { relationshipId, flowKind: 'primary', notes: null },
  });
  expect(reverted.document).toEqual(model);
  expectReplay(model, change);
  expectReplay(change.document, reverted);
  expect(() =>
    executeOperator(model, {
      operator: 'set_relationship_flow',
      input: { ...escalation, flowKind: 'primary' },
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
      operator: 'set_context_roots',
      input: { contextRef, rootRefs },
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
  const input = {
    contextKey: 'context.sale',
    name: 'Sale',
    label: '销售',
    partyA: { key: 'role.seller', name: 'Seller', label: '卖方' },
  };
  const result = executeOperator(model, {
    operator: 'create_contract_context',
    input,
  });
  const { contextId, contractId, partyRoleIds } = result.result;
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
      ...input.partyA,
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
      attributes: [{ name: 'signed_at', timeRole: 'occurrence' }],
    },
  ]);
  expect(result.createdIds).toEqual([contextId, ...partyRoleIds, contractId]);
  expectReplay(model, result);
  expect(() =>
    executeOperator(result.document, {
      operator: 'create_contract_context',
      input,
    }),
  ).toThrow(expect.objectContaining({ code: 'key.duplicate' }));
});

it('records compensation with a confirmation and can attach additional proof', () => {
  const model = createProcurementModel();
  const ref = (key: string) =>
    model.entities.find((item) => item.key === key)!.id;
  const contextRef = ref('context.procurement');
  const original = ref('request.payment');
  const branch = executeOperator(model, {
    operator: 'record_breach_outcome',
    input: {
      requestRef: original,
      condition: '未按期支付',
      outcome: {
        kind: 'compensation_pair',
        request: {
          name: 'Refund Request',
          label: '退款申请',
          responsibleRoleRef: ref('role.buyer'),
          deadlineMeaning: '次日此时前退款',
        },
        confirmation: {
          key: 'confirmation.refund',
          name: 'Refund Confirmation',
          label: '退款确认',
        },
      },
    },
  });
  const requestId = branch.result.outcomeRef;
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
    operator: 'batch_add_evidence_stubs',
    input: {
      evidences: [
        {
          key: 'evidence.refund-receipt',
          name: 'Refund Receipt',
          label: '退款回执',
          stage: 'fulfillment',
          contextRef,
          responsibleRoleRef: ref('role.seller'),
          times: [
            {
              name: 'created_at',
              timeRole: 'occurrence',
              label: '退清时间',
              meaning: '回执记载的退清时间',
            },
          ],
        },
      ],
    },
  });
  const [receiptId] = receipt.createdIds;
  const closed = executeOperator(receipt.document, {
    operator: 'split_evidence_to_pair',
    input: {
      evidenceRef: receiptId!,
      request: { mode: 'reuse', ref: requestId },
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
      operator: 'promote_evidence_to_confirmation',
      input: {
        evidenceRef,
        requestRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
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
