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
    const input = { entityId: 'request.payment', field: 'label' } as const;
    const execute = (value: string, entityId: string = input.entityId) =>
      executeOperator(
        document,
        {
          operator: 'rename_entity',
          input: { ...input, entityId, value },
        },
        { source: 'ui' },
      );
    expect(() => execute('   ')).toThrow(ZodError);
    expect(() => execute('请付款', 'request.missing')).toThrow(
      expect.objectContaining({ code: 'entity.notFound' }),
    );
    const result = execute('  请付款  ');
    expect(result).toMatchObject({
      operator: 'rename_entity',
      affectedIds: ['request.payment'],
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

  it('allocates a deterministic context ID and avoids IDs reserved by generated components', () => {
    const document = createProcurementModel();
    document.entities.push(
      {
        type: 'entity',
        category: 'role',
        kind: 'context',
        id: 'role.transport',
        contextRef: 'context.procurement',
        name: 'Transport',
        label: '运输',
      },
      {
        type: 'entity',
        category: 'participant',
        kind: 'party',
        id: 'context.role-transport.party-a',
        name: 'Existing object',
        label: '既有对象',
      },
    );
    const command = {
      operator: 'expand_context_role',
      input: { contextRoleId: 'role.transport' },
    } as const;
    const first = executeOperator(document, command, { source: 'ui' });
    const second = executeOperator(document, command, { source: 'agent' });
    expect(first.result.contextId).toBe('context.role-transport-2');
    expect(first).toEqual(second);
    expect(first.createdIds).toHaveLength(5);
  });
});
