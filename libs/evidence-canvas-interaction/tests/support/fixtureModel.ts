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
  parentContextRef?: string,
): EntityAST => ({
  type: 'entity',
  id,
  category: 'context',
  kind,
  name,
  label,
  rootRefs,
  ...(parentContextRef === undefined ? {} : { parentContextRef }),
});

const role = (
  id: string,
  name: string,
  label: string,
  contextRef: string,
): EntityAST => ({
  type: 'entity',
  id,
  category: 'role',
  kind: 'party',
  name,
  label,
  contextRef,
});

const party = (id: string, name: string, label: string): EntityAST => ({
  type: 'entity',
  id,
  category: 'participant',
  kind: 'party',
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
  contextRef: 'context.product-procurement',
  bindings: {
    request: { ref: 'evidence.delivery-request' },
  },
  expression: 'request.expired_at - request.started_at',
  resultType: 'duration',
  target: {
    entityRef: 'evidence.delivery-request',
    attribute: 'delivery_window',
  },
};

const completion: RuleAST = {
  type: 'rule',
  id: 'rule.delivery-completion',
  kind: 'completion',
  label: '交付完成（Delivery Completion）',
  description: '交付确认到达即视为交付请求完成。',
  contextRef: 'context.product-procurement',
  bindings: {
    request: { ref: 'evidence.delivery-request' },
    confirmation: { ref: 'evidence.delivery-confirmation' },
  },
  expression: 'confirmation.confirmed_at <= request.expired_at',
  resultType: 'bool',
};

/**
 * Two nested Contexts, one free party pair, one Fulfillment pair with a proof,
 * a cross-Context reference and explicit responsibility fields.
 */
export const createFixtureDocument = (): DomainModelDocument => ({
  manifest: {
    type: 'fm_model',
    schemaVersion: '8.0',
    id: 'fixture-desktop-layout',
    name: '桌面画布布局夹具',
    version: '1.0.0',
    ruleLanguage: 'CEL',
    entryContextRefs: ['context.product-procurement'],
  },
  entities: [
    context(
      'context.product-sourcing',
      'Product Sourcing',
      '前期采购',
      'pre_contract',
      ['evidence.rfp'],
      'context.product-procurement',
    ),
    context(
      'context.product-procurement',
      'Product Procurement',
      '商品采购',
      'contract',
      ['evidence.procurement-contract'],
    ),
    context(
      'context.product-catalog',
      'Product Catalog',
      '商品目录',
      'domain',
      ['thing.inventory'],
    ),
    evidence(
      'evidence.rfp',
      'RFP',
      '询价单',
      'other_evidence',
      'context.product-sourcing',
      [timestamp('occurrence', 'created_at', '创建时间', '采购方创建')],
    ),
    evidence(
      'evidence.procurement-contract',
      'Procurement Contract',
      '商品采购协议',
      'contract',
      'context.product-procurement',
      [timestamp('occurrence', 'signed_at', '签署时间', '双方签署')],
      {
        roleRefs: ['role.buyer', 'role.supplier'],
      },
    ),
    role('role.buyer', 'Buyer', '采购方', 'context.product-procurement'),
    role('role.supplier', 'Supplier', '供应方', 'context.product-procurement'),
    evidence(
      'evidence.delivery-request',
      'Delivery Request',
      '交付请求',
      'fulfillment_request',
      'context.product-procurement',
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
        responsibleRoleRef: 'role.supplier',
      },
    ),
    evidence(
      'evidence.delivery-confirmation',
      'Delivery Confirmation',
      '交付确认',
      'fulfillment_confirmation',
      'context.product-procurement',
      [timestamp('occurrence', 'confirmed_at', '确认时间', '采购方确认')],
      { responsibleRoleRef: 'role.buyer' },
    ),
    evidence(
      'evidence.delivery-note',
      'Delivery Note',
      '签收单',
      'other_evidence',
      'context.product-procurement',
      [timestamp('occurrence', 'created_at', '创建时间', '供应方出具')],
    ),
    party('participant.buyer', 'Buyer Org', '采购方企业'),
    party('participant.supplier', 'Supplier Org', '供应方企业'),
    {
      type: 'entity',
      id: 'participant.product',
      category: 'participant',
      kind: 'thing',
      name: 'Product',
      label: '商品',
      contextRef: 'context.product-catalog',
    },
    {
      type: 'entity',
      id: 'thing.inventory',
      category: 'participant',
      kind: 'thing',
      name: 'Inventory',
      label: '库存',
      contextRef: 'context.product-catalog',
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
      'participant.buyer',
      'role.buyer',
      '采购方企业扮演采购方',
    ),
    relationship(
      'relation.supplier-plays-role',
      'plays_role',
      'participant.supplier',
      'role.supplier',
      '供应方企业扮演供应方',
    ),
    relationship(
      'relation.confirmation-references-request',
      'references',
      'evidence.delivery-confirmation',
      'evidence.delivery-request',
      '交付确认回应交付请求',
    ),
    relationship(
      'relation.note-references-confirmation',
      'references',
      'evidence.delivery-note',
      'evidence.delivery-confirmation',
      '签收单证明交付确认',
    ),
    relationship(
      'relation.request-references-product',
      'references',
      'evidence.delivery-request',
      'participant.product',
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
