import { describe, expect, it } from 'vitest';

import type { DomainModelDocument } from '@evidence/schema';

import { createDomainGraph } from './graph.js';
import {
  aliasFor,
  bindingsForAliases,
  collectCelCandidates,
  derivationRuleOf,
} from '@evidence/cel';

const document = (): DomainModelDocument => ({
  manifest: {
    type: 'fm_model',
    id: 'cel-candidates',
    name: 'CEL 候选夹具（CEL Candidates Fixture）',
    ruleLanguage: 'CEL',
    entryContextRefs: ['e0d0675e-06b3-5915-af89-0107287723fe'],
  },
  entities: [
    {
      type: 'entity',
      id: 'e0d0675e-06b3-5915-af89-0107287723fe',
      key: 'context.procurement',
      category: 'context',
      kind: 'contract',
      name: 'Procurement',
      label: '商品采购',
      rootRefs: ['35f8cb1d-50ea-5a11-a3d0-20b967bfd12a'],
    },
    {
      type: 'entity',
      id: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
      key: 'evidence.contract',
      category: 'evidence',
      kind: 'contract',
      name: 'Procurement Contract',
      label: '采购协议',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      roleRefs: [
        '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
        'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
      ],
      attributes: [
        {
          name: 'unit_price',
          label: '单价（Unit Price）',
          meaning: '双方议定单价。',
          valueType: 'money',
          required: false,
          keyData: true,
        },
      ],
    },
    {
      type: 'entity',
      id: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      key: 'evidence.request',
      category: 'evidence',
      kind: 'fulfillment_request',
      name: 'Shipment Request',
      label: '发货请求',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      responsibleRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      attributes: [
        {
          name: 'quantity',
          label: '数量（Quantity）',
          meaning: '请求方填写。',
          valueType: 'int',
          required: true,
          keyData: true,
        },
        {
          name: 'total_amount',
          label: '请求金额（Total Amount）',
          meaning: '按数量与单价派生。',
          valueType: 'money',
          required: false,
          keyData: true,
          derivedByRuleRef: 'rule.request-total',
        },
      ],
    },
    {
      type: 'entity',
      id: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      key: 'role.buyer',
      category: 'role',
      kind: 'party',
      name: 'Buyer',
      label: '采购方',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    },
    {
      type: 'entity',
      id: 'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
      key: 'role.supplier',
      category: 'role',
      kind: 'party',
      name: 'Supplier',
      label: '供应方',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    },
  ],
  stories: [],
  readStories: [],
  journeys: [],
  relationships: [],
  rules: [
    {
      type: 'rule',
      id: 'rule.request-total',
      kind: 'derivation',
      label: '请求金额派生',
      description: '请求数量乘以合同单价。',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      bindings: {
        request: { ref: '9f790b4d-f91f-59f1-afa0-5408679f49dd' },
        contract: { ref: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a' },
      },
      expression: 'request.quantity * contract.unit_price',
      resultType: 'money',
      target: {
        entityRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
        attribute: 'total_amount',
      },
    },
  ],
});

describe('collectCelCandidates', () => {
  it('reuses the existing bindings of the derivation rule', () => {
    const graph = createDomainGraph(document());
    const candidates = collectCelCandidates({
      graph,
      entityRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      ruleId: 'rule.request-total',
    });

    expect(candidates.map((candidate) => candidate.alias)).toEqual([
      'request',
      'contract',
    ]);
    expect(candidates[1]?.attributes.map((item) => item.name)).toEqual([
      'unit_price',
    ]);
  });

  it('seeds `self` and sibling objects when no rule exists yet', () => {
    const graph = createDomainGraph(document());
    const candidates = collectCelCandidates({
      graph,
      entityRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    });
    const aliases = candidates.map((candidate) => candidate.alias);

    expect(aliases[0]).toBe('self');
    expect(aliases).toContain('contract');
    expect(aliases).not.toContain('buyer');
    expect(aliases).not.toContain('procurement');
  });
});

it('selects the same business key for colliding CEL aliases regardless of UUID or input order', () => {
  const model = document();
  const contract = model.entities.find(
    ({ key }) => key === 'evidence.contract',
  )!;
  model.entities.unshift({
    ...contract,
    key: 'other.contract',
    id: '01000008-0000-5000-8000-000000000000',
  });
  const candidates = collectCelCandidates({
    graph: createDomainGraph(model),
    entityRef: model.entities.find(({ key }) => key === 'evidence.request')!.id,
  });
  expect(candidates.filter(({ alias }) => alias === 'contract')).toMatchObject([
    { ref: contract.id },
  ]);
});

describe('bindingsForAliases', () => {
  it('turns picked aliases into rule bindings', () => {
    const graph = createDomainGraph(document());
    const candidates = collectCelCandidates({
      graph,
      entityRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    });

    expect(bindingsForAliases(candidates, ['self', 'contract'])).toEqual({
      self: { ref: '9f790b4d-f91f-59f1-afa0-5408679f49dd' },
      contract: { ref: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a' },
    });
  });

  it('drops aliases that are not candidates', () => {
    const graph = createDomainGraph(document());
    const candidates = collectCelCandidates({
      graph,
      entityRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    });

    expect(bindingsForAliases(candidates, ['nope'])).toEqual({});
  });
});

describe('aliasFor', () => {
  it('keeps a CEL-safe alias from the last business key segment', () => {
    expect(aliasFor('evidence.contract', 'evidence')).toBe('contract');
    expect(aliasFor('evidence.request-1', 'evidence')).toBe('request_1');
  });
});

describe('derivationRuleOf', () => {
  it('reads the rule bound to the attribute', () => {
    const graph = createDomainGraph(document());

    expect(
      derivationRuleOf(
        graph,
        '9f790b4d-f91f-59f1-afa0-5408679f49dd',
        'total_amount',
      )?.id,
    ).toBe('rule.request-total');
    expect(
      derivationRuleOf(
        graph,
        '9f790b4d-f91f-59f1-afa0-5408679f49dd',
        'quantity',
      ),
    ).toBeUndefined();
  });
});
