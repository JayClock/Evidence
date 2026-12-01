import { describe, expect, it } from 'vitest';

import type {
  DomainModelDocument,
  EntityAST,
} from '@evidence-poc/evidence-schema';

import { contractModel, link } from '../../tests/support/contractContexts.js';
import {
  auditContractContextConnectivity,
  auditDomainComponentNaming,
} from './lintRules.js';

const domainRole = (id: string, name: string, label: string): EntityAST => ({
  type: 'entity',
  id,
  category: 'role',
  kind: 'domain',
  name,
  label,
  contextRef: 'context.pricing',
});

const calculatorThing = (
  id: string,
  name: string,
  label: string,
): EntityAST => ({
  type: 'entity',
  id,
  category: 'participant',
  kind: 'thing',
  name,
  label,
  contextRef: 'context.pricing',
  domainRole: 'calculator',
});

const modelWith = (entities: readonly EntityAST[]): DomainModelDocument => ({
  manifest: {
    type: 'fm_model',
    schemaVersion: '7.0',
    id: 'advisory-fixture',
    name: '命名建议样例',
    version: '1.0.0',
    ruleLanguage: 'CEL',
    entryContextRefs: ['context.pricing'],
  },
  entities: [...entities],
  stories: [],
  relationships: [],
  rules: [],
});

describe('auditDomainComponentNaming', () => {
  it('says nothing about a component named after what it does', () => {
    expect(
      auditDomainComponentNaming(
        modelWith([
          domainRole('role.pricer', 'Discount Calculator', '折扣计价器'),
          domainRole('role.auditor', 'Eligibility Reviewer', '资格审核员'),
          calculatorThing(
            'thing.tier',
            'Tiered Price Calculator',
            '阶梯价计算器',
          ),
          calculatorThing(
            'thing.eligibility',
            'Eligibility Checker',
            '资格检查器',
          ),
        ]),
      ),
    ).toEqual([]);
  });

  it('points at a component named after the work instead of the actor', () => {
    const advisories = auditDomainComponentNaming(
      modelWith([
        domainRole('role.discount', 'Discount Calculator', '折扣算法'),
        calculatorThing('thing.price', 'Pricing Calculation', '价格计算'),
      ]),
    );

    expect(advisories.map((advisory) => advisory.entityId)).toEqual([
      'role.discount',
      'thing.price',
    ]);
    expect(advisories[0]?.suggestion).toBe('折扣计算器');

    for (const advisory of advisories) {
      expect(advisory.code).toBe('ROLE_DOMAIN_NAME_NOT_ANTHROPOMORPHIC');
      expect(advisory.message).toContain(advisory.suggestion);
    }
  });

  it('leaves parties and plain things alone', () => {
    expect(
      auditDomainComponentNaming(
        modelWith([
          {
            type: 'entity',
            id: 'role.buyer',
            category: 'role',
            kind: 'party',
            name: 'Buyer',
            label: '采购方',
            contextRef: 'context.pricing',
          },
          {
            type: 'entity',
            id: 'thing.course',
            category: 'participant',
            kind: 'thing',
            name: 'Course',
            label: '课程',
            contextRef: 'context.pricing',
          },
        ]),
      ),
    ).toEqual([]);
  });
});

describe('auditContractContextConnectivity', () => {
  it('allows a single contract', () => {
    expect(auditContractContextConnectivity(contractModel('only'))).toEqual([]);
  });

  it.each([
    link('provider.receipt', 'core.socket', 'plays_role'),
    link('core.agreement', 'provider.receipt'),
  ])('connects both contracts through $kind', (edge) => {
    const model = contractModel('core', 'provider');
    model.relationships.push(edge);
    expect(auditContractContextConnectivity(model)).toEqual([]);
  });

  it('recognizes a shared domain even when contracts reference different things in it', () => {
    const model = contractModel('core', 'payment', 'other');
    model.entities.push(
      {
        type: 'entity',
        category: 'context',
        kind: 'domain',
        id: 'catalog',
        name: 'Product Catalog',
        label: '商品目录',
      },
      ...(
        [
          ['product', 'Product', '商品'],
          ['price', 'Price', '价格'],
        ] as const
      ).map(
        ([id, name, label]) =>
          ({
            type: 'entity',
            category: 'participant',
            kind: 'thing',
            id,
            name,
            label,
            contextRef: 'catalog',
          }) as const,
      ),
    );
    model.relationships.push(
      link('core.agreement', 'product'),
      link('payment.agreement', 'price'),
    );
    expect(
      auditContractContextConnectivity(model).map(({ entityId }) => entityId),
    ).toEqual(['other']);
  });

  it('reports each isolated contract in ID order even with local references, signing channels or an exclusive domain', () => {
    const model = contractModel('z', 'a');
    model.entities.push(
      {
        type: 'entity',
        category: 'context',
        kind: 'pre_contract',
        id: 'channel',
        name: 'Inquiry',
        label: '询价',
        parentContextRef: 'a',
      },
      {
        type: 'entity',
        category: 'context',
        kind: 'domain',
        id: 'domain',
        name: 'Goods',
        label: '商品目录',
      },
      {
        type: 'entity',
        category: 'participant',
        kind: 'thing',
        id: 'product',
        name: 'Product',
        label: '商品',
        contextRef: 'domain',
      },
    );
    model.relationships.push(
      link('a.agreement', 'a.receipt'),
      link('z.agreement', 'product'),
      link('z.receipt', 'product'),
    );
    const advisories = auditContractContextConnectivity(model);
    expect(advisories.map(({ code, entityId }) => [code, entityId])).toEqual([
      ['CONTRACT_CONTEXT_ISOLATED', 'a'],
      ['CONTRACT_CONTEXT_ISOLATED', 'z'],
    ]);
    expect(advisories[0]?.message).toContain('「合同2」');
  });
});
