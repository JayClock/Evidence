import {
  type AttributeAST,
  type DomainModelDocument,
  type EntityAST,
  type RelationshipAST,
  type RuleAST,
} from '@evidence-poc/evidence-schema';
import {
  createDomainGraph,
  type DomainGraph,
} from '@evidence-poc/evidence-model-core';

import {
  computeFulfillmentLayout,
  type DomainGraphLayout,
} from '../../src/index.js';

const timestamp = (
  role: import('@evidence-poc/evidence-schema').TimeRole,
  name: string,
  label: string,
  meaning: string,
): AttributeAST => ({
  name,
  label,
  meaning,
  valueType: 'timestamp',
  required: true,
  keyData: true,
  timeRole: role,
});

const context = (
  id: string,
  name: string,
  label: string,
  kind: 'contract' | 'domain' | 'pre_contract',
  rootRefs: string[],
): EntityAST => ({
  type: 'entity',
  id,
  key: fixtureKey(id),
  category: 'context',
  kind,
  name,
  label,
  rootRefs,
});

const role = (
  id: string,
  name: string,
  label: string,
  contextRef: string,
): EntityAST => ({
  type: 'entity',
  id,
  key: fixtureKey(id),
  category: 'role',
  kind: 'party',
  name,
  label,
  contextRef,
});

const party = (id: string, name: string, label: string): EntityAST => ({
  type: 'entity',
  id,
  key: fixtureKey(id),
  category: 'participant',
  kind: 'party',
  contextRef: 'f1ce3090-1166-55d6-ab37-36bcecda11bd',
  name,
  label,
});

const evidence = (
  id: string,
  name: string,
  label: string,
  kind:
    | 'contract'
    | 'fulfillment_request'
    | 'fulfillment_confirmation'
    | 'other_evidence',
  contextRef: string,
  attributes: AttributeAST[],
  extra: { roleRefs?: string[]; responsibleRoleRef?: string } = {},
): EntityAST => ({
  type: 'entity',
  id,
  key: fixtureKey(id),
  category: 'evidence',
  kind,
  name,
  label,
  contextRef,
  attributes,
  ...extra,
});

const relationship = (
  id: string,
  kind: 'plays_role' | 'references',
  sourceRef: string,
  targetRef: string,
  label: string,
): RelationshipAST => ({
  type: 'relationship',
  id,
  kind,
  sourceRef,
  targetRef,
  label,
});

const derivation: RuleAST = {
  type: 'rule',
  id: 'rule.delivery-window',
  kind: 'derivation',
  label: '交付期限（Delivery Window）',
  description: '交付期限由合同约定天数与请求开始时间算出。',
  contextRef: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
  bindings: {
    request: { ref: '6ac6863c-9d02-5af7-a463-9c4021c495f4' },
  },
  expression: 'request.expired_at - request.started_at',
  resultType: 'duration',
  target: {
    entityRef: '6ac6863c-9d02-5af7-a463-9c4021c495f4',
    attribute: 'delivery_window',
  },
};

const completion: RuleAST = {
  type: 'rule',
  id: 'rule.delivery-completion',
  kind: 'completion',
  trigger: {
    event: 'on_emit',
    subjectRef: '6b402d90-a772-5e64-a301-e5b2404b8ef3',
    requestRef: '6ac6863c-9d02-5af7-a463-9c4021c495f4',
  },
  label: '交付完成（Delivery Completion）',
  description: '交付确认到达即视为交付请求完成。',
  contextRef: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
  bindings: {
    request: { ref: '6ac6863c-9d02-5af7-a463-9c4021c495f4' },
    confirmation: { ref: '6b402d90-a772-5e64-a301-e5b2404b8ef3' },
  },
  expression: 'confirmation.confirmed_at <= request.expired_at',
  resultType: 'bool',
};

/**
 * Peer Contexts, one free party pair, one Fulfillment pair with a proof,
 * a cross-Context reference and explicit responsibility fields.
 */
const businessKeys = new Map([
  ['35c9520e-e827-5d80-9f42-d2a4e1ad217f', 'context.product-sourcing'],
  ['b42f9151-623d-5450-b4a0-8d9713d923bf', 'context.product-procurement'],
  ['f1ce3090-1166-55d6-ab37-36bcecda11bd', 'context.product-catalog'],
  ['9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634', 'role.buyer'],
  ['d3b950a6-2c37-5e79-ab67-bf0d3bcf8f05', 'role.supplier'],
  ['bab41fd4-d764-53a0-a8a0-5c0daca7879c', 'party.buyer-org'],
  ['0ed8853d-b4f8-5770-ae29-f472dc7e7ef6', 'party.supplier-org'],
  ['5f4b9e51-5c38-5657-ac39-e7af452ad0e4', 'evidence.delivery-note'],
  ['c9cbf8ff-62f8-579e-a7cb-78fd6930cd79', 'evidence.rfp'],
  ['4eb82518-e7e4-562a-a62b-694d6ed9f940', 'evidence.procurement-contract'],
  ['6ac6863c-9d02-5af7-a463-9c4021c495f4', 'evidence.delivery-request'],
  ['6b402d90-a772-5e64-a301-e5b2404b8ef3', 'evidence.delivery-confirmation'],
]);
const fixtureKey = (id: string) => businessKeys.get(id)!;

export const createFixtureDocument = (): DomainModelDocument => ({
  manifest: {
    type: 'fm_model',
    schemaVersion: '11.0',
    id: 'fixture-desktop-layout',
    name: '桌面画布布局夹具',
    version: '1.0.0',
    ruleLanguage: 'CEL',
    entryContextRefs: ['b42f9151-623d-5450-b4a0-8d9713d923bf'],
  },
  entities: [
    context(
      '35c9520e-e827-5d80-9f42-d2a4e1ad217f',
      'Product Sourcing',
      '前期采购',
      'pre_contract',
      ['c9cbf8ff-62f8-579e-a7cb-78fd6930cd79'],
    ),
    context(
      'b42f9151-623d-5450-b4a0-8d9713d923bf',
      'Product Procurement',
      '商品采购',
      'contract',
      ['4eb82518-e7e4-562a-a62b-694d6ed9f940'],
    ),
    context(
      'f1ce3090-1166-55d6-ab37-36bcecda11bd',
      'Product Catalog',
      '商品目录',
      'domain',
      ['5afa0590-beb3-53e9-a423-4578e2f61936'],
    ),
    evidence(
      'c9cbf8ff-62f8-579e-a7cb-78fd6930cd79',
      'RFP',
      '询价单',
      'other_evidence',
      '35c9520e-e827-5d80-9f42-d2a4e1ad217f',
      [timestamp('occurrence', 'created_at', '创建时间', '采购方创建')],
    ),
    evidence(
      '4eb82518-e7e4-562a-a62b-694d6ed9f940',
      'Procurement Contract',
      '商品采购协议',
      'contract',
      'b42f9151-623d-5450-b4a0-8d9713d923bf',
      [timestamp('occurrence', 'signed_at', '签署时间', '双方签署')],
      {
        roleRefs: [
          '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
          'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
        ],
      },
    ),
    role(
      '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
      'Buyer',
      '采购方',
      'b42f9151-623d-5450-b4a0-8d9713d923bf',
    ),
    role(
      'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
      'Supplier',
      '供应方',
      'b42f9151-623d-5450-b4a0-8d9713d923bf',
    ),
    evidence(
      '6ac6863c-9d02-5af7-a463-9c4021c495f4',
      'Delivery Request',
      '交付请求',
      'fulfillment_request',
      'b42f9151-623d-5450-b4a0-8d9713d923bf',
      [
        timestamp('start', 'started_at', '开始时间', '采购方发起'),
        timestamp('deadline', 'expired_at', '截止时间', '合同约定'),
        {
          name: 'delivery_window',
          label: '交付期限（Delivery Window）',
          meaning: '由合同天数与开始时间派生。',
          valueType: 'duration',
          required: true,
          keyData: true,
          derivedByRuleRef: 'rule.delivery-window',
        },
      ],
      {
        responsibleRoleRef: 'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
      },
    ),
    evidence(
      '6b402d90-a772-5e64-a301-e5b2404b8ef3',
      'Delivery Confirmation',
      '交付确认',
      'fulfillment_confirmation',
      'b42f9151-623d-5450-b4a0-8d9713d923bf',
      [timestamp('occurrence', 'confirmed_at', '确认时间', '采购方确认')],
      { responsibleRoleRef: '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634' },
    ),
    evidence(
      '5f4b9e51-5c38-5657-ac39-e7af452ad0e4',
      'Delivery Note',
      '签收单',
      'other_evidence',
      'b42f9151-623d-5450-b4a0-8d9713d923bf',
      [timestamp('occurrence', 'created_at', '创建时间', '供应方出具')],
    ),
    party('bab41fd4-d764-53a0-a8a0-5c0daca7879c', 'Buyer Org', '采购方企业'),
    party('0ed8853d-b4f8-5770-ae29-f472dc7e7ef6', 'Supplier Org', '供应方企业'),
    {
      type: 'entity',
      id: 'd1c8d619-49b7-5bbf-ab3e-c51a2d6f9182',
      key: 'participant.product',
      category: 'participant',
      kind: 'thing',
      name: 'Product',
      label: '商品',
      contextRef: 'f1ce3090-1166-55d6-ab37-36bcecda11bd',
    },
    {
      type: 'entity',
      id: '5afa0590-beb3-53e9-a423-4578e2f61936',
      key: 'thing.inventory',
      category: 'participant',
      kind: 'thing',
      name: 'Inventory',
      label: '库存',
      contextRef: 'f1ce3090-1166-55d6-ab37-36bcecda11bd',
      attributes: [
        {
          name: 'available_quantity',
          label: '可用数量（Available Quantity）',
          meaning: '库存系统维护。',
          valueType: 'decimal',
          required: true,
          keyData: true,
        },
      ],
    },
  ],
  stories: [],
  relationships: [
    relationship(
      'relation.buyer-plays-role',
      'plays_role',
      'bab41fd4-d764-53a0-a8a0-5c0daca7879c',
      '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
      '采购方企业扮演采购方',
    ),
    relationship(
      'relation.supplier-plays-role',
      'plays_role',
      '0ed8853d-b4f8-5770-ae29-f472dc7e7ef6',
      'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
      '供应方企业扮演供应方',
    ),
    relationship(
      'relation.confirmation-references-request',
      'references',
      '6b402d90-a772-5e64-a301-e5b2404b8ef3',
      '6ac6863c-9d02-5af7-a463-9c4021c495f4',
      '交付确认回应交付请求',
    ),
    relationship(
      'relation.note-references-confirmation',
      'references',
      '5f4b9e51-5c38-5657-ac39-e7af452ad0e4',
      '6b402d90-a772-5e64-a301-e5b2404b8ef3',
      '签收单证明交付确认',
    ),
    relationship(
      'relation.request-references-product',
      'references',
      '6ac6863c-9d02-5af7-a463-9c4021c495f4',
      'd1c8d619-49b7-5bbf-ab3e-c51a2d6f9182',
      '交付请求指向商品',
    ),
  ],
  rules: [derivation, completion],
});

export interface FixtureModel {
  document: DomainModelDocument;
  graph: DomainGraph;
  layout: DomainGraphLayout;
}

export const createFixtureModel = (): FixtureModel => {
  const document = createFixtureDocument();
  const graph = createDomainGraph(document);

  return { document, graph, layout: computeFulfillmentLayout(graph) };
};
