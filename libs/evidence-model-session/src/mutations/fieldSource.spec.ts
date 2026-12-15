import { describe, expect, it } from 'vitest';
import type { AttributeSource } from '@evidence/schema';
import { buildKeyDataLedger, analyzeTraceability } from '@evidence/model-core';
import {
  createCapabilityModel,
  createProcurementModel,
} from '@evidence/model-core/testing';
import { createModelSession } from '../session/createModelSession.js';

import { bindKeyDataSourceMutator } from './fieldSource.js';

const withPublisher = (contextRef = 'e0d0675e-06b3-5915-af89-0107287723fe') => {
  const document = createProcurementModel();
  document.entities.push({
    type: 'entity',
    category: 'participant',
    kind: 'party',
    id: '13dc0364-ba36-50cb-a3cc-8a207f944d61',
    key: 'party.publisher',
    name: 'Publisher',
    label: '出版方',
    contextRef,
    attributes: [
      {
        name: 'price',
        label: '报价',
        meaning: '出版方的报价',
        valueType: 'int',
        required: false,
        keyData: true,
      },
    ],
  });
  return document;
};
const publisherPrice = {
  kind: 'reference',
  entityRef: '13dc0364-ba36-50cb-a3cc-8a207f944d61',
  attribute: 'price',
} as const;

describe('field source', () => {
  it('creates an optional field from a declared output and rolls back its binding with one undo', () => {
    const model = createCapabilityModel();
    const role = model.entities.find((e) => e.key === 'role.pricing');
    if (role?.category !== 'role') throw new Error('Missing pricing role');
    const operation = role.capabilities![0]!;
    operation.outputs.push({
      ...operation.outputs[0]!,
      name: 'fee',
      required: false,
    });
    const evidenceRef = model.entities.find(
      (e) => e.category === 'evidence' && e.kind === 'contract',
    )!.id;
    const source = {
      kind: 'capability-output',
      roleRef: role.id,
      operation: operation.name,
      output: 'fee',
    } as const;
    const session = createModelSession({ document: model });
    const bind = (output: string) =>
      session.dispatch({
        operator: 'upsert_entities',
        input: {
          entities: [
            {
              ref: evidenceRef,
              keyDataSources: [
                {
                  attribute: 'fee_minor',
                  decision: {
                    kind: 'direct',
                    source: { ...source, output },
                    createFromOutput: true,
                  },
                },
              ],
            },
          ],
        },
      });
    expect(() => bind('missing')).toThrow();
    expect(session.getDocument()).toEqual(model);
    bind('fee');
    expect(
      session.getGraph().attribute(evidenceRef, 'fee_minor'),
    ).toMatchObject({
      valueType: 'int',
      required: false,
      keyData: true,
      source,
    });
    bind('fee');
    expect(session.undo()).toBe(true);
    expect(session.getDocument()).toEqual(model);
  });

  it.each([
    [publisherPrice, 'not a valid reference provider'],
    [
      {
        kind: 'reference',
        entityRef: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
        attribute: 'missing',
      },
      'Unknown source attribute',
    ],
    [
      {
        kind: 'reference',
        entityRef: 'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
        attribute: 'product_code',
      },
      'same value type',
    ],
  ] satisfies [AttributeSource, string][])(
    'rejects %j before replacing an existing rule',
    (source, reason) => {
      const document = withPublisher();
      const before = structuredClone(document);
      expect(() =>
        bindKeyDataSourceMutator(document, {
          evidenceRef: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
          attribute: 'total_minor_units',
          decision: { kind: 'direct', source },
        }),
      ).toThrowError(
        expect.objectContaining({
          code: 'attribute.source',
          message: expect.stringContaining(reason),
        }),
      );
      expect(document).toEqual(before);
    },
  );

  it('accepts a Domain Party provider and resolves it in the ledger and lineage', () => {
    const document = withPublisher('2da449be-a588-5bae-a003-e992e75c00de');
    const session = createModelSession({ document });
    session.dispatch({
      operator: 'upsert_entities',
      input: {
        entities: [
          {
            ref: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
            keyDataSources: [
              {
                attribute: 'total_minor_units',
                decision: { kind: 'direct', source: publisherPrice },
              },
            ],
          },
        ],
      },
    });
    const edited = session.getDocument();
    expect(session.getGraph().getRule('rule.contract-total')).toBeUndefined();
    expect(buildKeyDataLedger(edited).entries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          entityRef: '13dc0364-ba36-50cb-a3cc-8a207f944d61',
          attribute: 'price',
          source: 'domain-source',
        }),
        expect.objectContaining({
          entityRef: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
          attribute: 'total_minor_units',
          source: 'domain-source',
          providers: [
            {
              alias: 'price',
              ref: '13dc0364-ba36-50cb-a3cc-8a207f944d61',
              attribute: 'price',
            },
          ],
        }),
      ]),
    );
    expect(analyzeTraceability(edited).document.edges).toContainEqual({
      source: '13dc0364-ba36-50cb-a3cc-8a207f944d61#price',
      target: 'bec92c11-2455-5e8f-a8c0-07e6e3759259#total_minor_units',
      sourceKind: 'reference',
    });
    expect(session.undo()).toBe(true);
    expect(session.getDocument()).toEqual(document);
  });
  it('allocates the same available rule ID when an edit is undone and repeated', () => {
    const document = createProcurementModel();
    const stem = 'rule.request.payment.requested-minor-units';
    document.rules.push({
      ...document.rules.find(({ kind }) => kind === 'completion')!,
      id: stem,
    });
    const session = createModelSession({ document });
    const apply = () =>
      session.dispatch({
        operator: 'upsert_entities',
        input: {
          entities: [
            {
              ref: '186b3e07-8be8-5cea-ad93-f899c416d066',
              keyDataSources: [
                {
                  attribute: 'requested_minor_units',
                  decision: {
                    kind: 'expression',
                    expression: 'procurement.quantity',
                  },
                },
              ],
            },
          ],
        },
      });
    apply();
    const edited = session.getDocument();
    expect(edited.rules.at(-1)?.id).toBe(`${stem}-2`);
    session.undo();
    apply();
    expect(session.getDocument()).toEqual(edited);
  });

  it('edits a saved expression in place and retains collection aliases, business text and notes', () => {
    const document = createProcurementModel();
    const rule = document.rules.find(
      (rule) => rule.id === 'rule.contract-total',
    );
    if (!rule) throw new Error('Missing contract rule');
    rule.notes = '保留既有约定';
    rule.bindings.payments = {
      ref: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      cardinality: 'many',
    };
    const session = createModelSession({ document });
    const expression =
      'contract.quantity * size(payments.filter(p, p.paid_minor_units > 0))';
    session.dispatch({
      operator: 'upsert_entities',
      input: {
        entities: [
          {
            ref: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
            keyDataSources: [
              {
                attribute: 'total_minor_units',
                decision: { kind: 'expression', expression },
              },
            ],
          },
        ],
      },
    });
    expect(session.getGraph().getRule(rule.id)).toEqual({
      ...rule,
      expression,
    });
    expect(session.undo()).toBe(true);
    expect(session.getDocument()).toEqual(document);
  });

  it('rejects untraceable derivations without committing an edit', () => {
    const document = createProcurementModel();
    const session = createModelSession({ document });
    for (const expression of ['self.missing', '42', 'self.total_minor_units']) {
      expect(() =>
        session.dispatch({
          operator: 'upsert_entities',
          input: {
            entities: [
              {
                ref: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
                keyDataSources: [
                  {
                    attribute: 'quantity',
                    decision: { kind: 'expression', expression },
                  },
                ],
              },
            ],
          },
        }),
      ).toThrow();
    }
    expect(() =>
      session.dispatch({
        operator: 'upsert_entities',
        input: {
          entities: [
            {
              ref: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
              keyDataSources: [
                {
                  attribute: 'quantity',
                  decision: {
                    kind: 'derived',
                    rule: {
                      id: 'rule.cycle',
                      label: '循环公式',
                      description: '引用正在派生的字段',
                      expression: 'self.quantity',
                      bindings: {
                        self: { ref: 'bec92c11-2455-5e8f-a8c0-07e6e3759259' },
                      },
                      resultType: 'int',
                    },
                  },
                },
              ],
            },
          ],
        },
      }),
    ).toThrow(expect.objectContaining({ code: 'derivation.lineage' }));
    expect(session.canUndo()).toBe(false);
    expect(session.getDocument()).toBe(document);
  });
});
