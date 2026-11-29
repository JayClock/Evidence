import { describe, expect, it } from 'vitest';
import { contractModel, link } from '../../tests/support/contractContexts.js';
import { orderContractContexts } from './contextMap.js';
import { createDomainGraph } from './graph.js';

describe('orderContractContexts', () => {
  it('prioritizes entry contracts among independent contexts and keeps drafts without roots', () => {
    const model = contractModel('c', 'b', 'a');
    model.entities.push({
      type: 'entity',
      category: 'context',
      kind: 'contract',
      id: 'draft',
      label: '草案',
    });
    model.manifest.entryContextRefs = ['draft', 'b'];
    expect(orderContractContexts(createDomainGraph(model))).toEqual([
      {
        contextId: 'b',
        contractRef: 'b.agreement',
        label: 'b',
        isEntry: true,
        dependsOnContextIds: [],
      },
      {
        contextId: 'draft',
        contractRef: null,
        label: '草案',
        isEntry: true,
        dependsOnContextIds: [],
      },
      {
        contextId: 'a',
        contractRef: 'a.agreement',
        label: 'a',
        isEntry: false,
        dependsOnContextIds: [],
      },
      {
        contextId: 'c',
        contractRef: 'c.agreement',
        label: 'c',
        isEntry: false,
        dependsOnContextIds: [],
      },
    ]);
  });

  it('emits consumers before providers across multiple levels and deduplicates parallel dependency kinds', () => {
    const model = contractModel('z-core', 'b-payment', 'a-bank', 'c-audit');
    model.manifest.entryContextRefs = ['a-bank'];
    model.relationships.push(
      link('b-payment.receipt', 'z-core.socket', 'plays_role'),
      link('z-core.agreement', 'b-payment.receipt'),
      link('a-bank.receipt', 'b-payment.socket', 'plays_role'),
      link('z-core.agreement', 'c-audit.receipt'),
    );
    const ordered = orderContractContexts(createDomainGraph(model));
    expect(
      ordered.map(({ contextId, dependsOnContextIds }) => [
        contextId,
        dependsOnContextIds,
      ]),
    ).toEqual([
      ['z-core', ['b-payment', 'c-audit']],
      ['b-payment', ['a-bank']],
      ['a-bank', []],
      ['c-audit', []],
    ]);
    model.entities.reverse();
    model.relationships.reverse();
    expect(orderContractContexts(createDomainGraph(model))).toEqual(ordered);
  });

  it('emits ready nodes first, then all nodes blocked by a cycle in entry and ID order', () => {
    const model = contractModel('a', 'b', 'c', 'z');
    model.manifest.entryContextRefs = ['c'];
    model.relationships.push(
      link('b.agreement', 'c.receipt'),
      link('c.agreement', 'b.receipt'),
      link('c.agreement', 'a.receipt'),
    );
    expect(
      orderContractContexts(createDomainGraph(model)).map(
        (flow) => flow.contextId,
      ),
    ).toEqual(['z', 'c', 'a', 'b']);
  });
});
