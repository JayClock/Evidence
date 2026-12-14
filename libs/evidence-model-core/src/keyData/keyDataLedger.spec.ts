import { describe, expect, it } from 'vitest';

import type { DomainModelDocument } from '@evidence/schema';

import { buildKeyDataLedger, keyDataEntryOf } from './keyDataLedger.js';

const document = (): DomainModelDocument => ({
  manifest: {
    type: 'fm_model',
    id: 'key-data-ledger',
    name: '关键数据夹具（Key Data Fixture）',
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
          name: 'delivery_address',
          source: { kind: 'fact' },
          label: '送货地址（Delivery Address）',
          meaning: '请求方填写。',
          valueType: 'string',
          required: false,
          keyData: true,
        },
        {
          name: 'penalty_amount',
          label: '违约金（Penalty）',
          meaning: '待补充提供方。',
          valueType: 'money',
          required: false,
          keyData: true,
        },
        {
          name: 'quantity',
          label: '数量（Quantity）',
          meaning: '按请求数量与合同单价派生。',
          valueType: 'int',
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
        tax_rate: { type: 'decimal' },
      },
      expression: 'request.quantity * contract.unit_price',
      resultType: 'money',
      target: {
        entityRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
        attribute: 'quantity',
      },
    },
  ],
});

describe('buildKeyDataLedger', () => {
  it('counts every key data item by the provider the checker accepts', () => {
    const ledger = buildKeyDataLedger(document());

    expect(ledger.entries).toHaveLength(4);
    expect(ledger.counts['contract-term']).toBe(1);
    expect(ledger.counts['request-input']).toBe(1);
    expect(ledger.counts['needs-decision']).toBe(1);
    expect(ledger.counts.derived).toBe(1);
  });

  it('lists the owed decision separately from the resolved items', () => {
    const ledger = buildKeyDataLedger(document());

    expect(ledger.decisionOwed.map((entry) => entry.attribute)).toEqual([
      'penalty_amount',
    ]);
    expect(ledger.derived.map((entry) => entry.attribute)).toEqual([
      'quantity',
    ]);
  });

  it('exposes the derivation providers so the inspector can name a source', () => {
    const ledger = buildKeyDataLedger(document());
    const derived = ledger.derived[0]!;

    expect(derived.ruleRef).toBe('rule.request-total');
    expect(derived.providers).toEqual([
      { alias: 'request', ref: '9f790b4d-f91f-59f1-afa0-5408679f49dd' },
      { alias: 'contract', ref: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a' },
      { alias: 'tax_rate', ref: '', valueType: 'decimal' },
    ]);
  });

  it('ignores attributes that are not marked as key data', () => {
    const ledger = buildKeyDataLedger(document());

    expect(
      ledger.entries.every((entry) => entry.attribute !== 'signed_at'),
    ).toBe(true);
    expect(
      keyDataEntryOf(
        document(),
        '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
        'unit_price',
      )?.source,
    ).toBe('contract-term');
    expect(
      keyDataEntryOf(
        document(),
        '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
        'missing',
      ),
    ).toBeUndefined();
  });
});
