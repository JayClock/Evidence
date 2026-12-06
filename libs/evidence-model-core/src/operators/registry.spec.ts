import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { createProcurementModel } from '../testing/modelFixture.js';
import { applyModelPatches } from '../session/jsonPatches.js';
import { executeOperator } from './execute.js';
import { MODEL_OPERATORS, type OperatorCommand } from './registry.js';

describe('atomic model operator registry', () => {
  it('assigns each named operator a channel and a strict object schema', () => {
    expect(Object.keys(MODEL_OPERATORS)).toEqual(
      Object.values(MODEL_OPERATORS).map(({ name }) => name),
    );
    expect(
      Object.values(MODEL_OPERATORS)
        .filter(({ channel }) => channel === 'ai-only')
        .map(({ name }) => name),
    ).toEqual(['batch_add_evidence_stubs', 'create_story', 'fork_story']);
    for (const def of Object.values(MODEL_OPERATORS)) {
      expect(def.label).not.toBe('');
      expect(def.description).not.toBe('');
      expect(def.inputSchema.safeParse({ unknown: true }).success).toBe(false);
    }
  });

  it('rejects AI-only and unknown command names before inspecting their input', () => {
    const document = createProcurementModel();
    expect(() =>
      executeOperator(
        document,
        {
          operator: 'batch_add_evidence_stubs',
          input: { evidences: [] },
        },
        { source: 'ui' },
      ),
    ).toThrow(expect.objectContaining({ code: 'operator.channelForbidden' }));
    expect(() =>
      executeOperator(
        document,
        {
          operator: 'constructor',
          input: {},
        } as unknown as OperatorCommand,
        { source: 'agent' },
      ),
    ).toThrow(expect.objectContaining({ code: 'operator.unknown' }));
  });

  it('validates command input, runs guards and materializes a reversible RFC 6902 transaction', () => {
    const document = createProcurementModel();
    const input = {
      entityId: '186b3e07-8be8-5cea-ad93-f899c416d066',
    } as const;
    const execute = (value: string, entityId: string = input.entityId) =>
      executeOperator(
        document,
        {
          operator: 'rename_entity',
          input: { entityId, label: value },
        },
        { source: 'ui' },
      );
    expect(() =>
      executeOperator(
        document,
        { operator: 'rename_entity', input },
        { source: 'ui' },
      ),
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
    const first = executeOperator(document, command, { source: 'ui' });
    const second = executeOperator(document, command, { source: 'agent' });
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
    expect(() => executeOperator(model, command, { source: 'agent' })).toThrow(
      expect.objectContaining({ code: 'rule.celInvalid' }),
    );
  }
});

it('creates a derivation and its target binding in one reversible transaction', () => {
  const model = createProcurementModel();
  const rule = model.rules.find((r) => r.kind === 'derivation')!;
  const target = { ...rule.target!, attribute: 'quantity' };
  const result = executeOperator(
    model,
    {
      operator: 'create_rule',
      input: {
        rule: { ...rule, id: 'rule.quantity', expression: '1', target },
      },
    },
    { source: 'ui' },
  );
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
    expect(() => executeOperator(model, command, { source: 'ui' })).toThrow(
      expect.objectContaining({ code: 'rule.celInvalid' }),
    );
  }
  expect(
    model.entities.find((e) => e.id === input.entityId)?.attributes,
  ).toContainEqual(
    expect.objectContaining({ name: 'quantity', valueType: 'int' }),
  );
});
