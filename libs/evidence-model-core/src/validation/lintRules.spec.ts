import { describe, expect, it } from 'vitest';

import type {
  DomainModelDocument,
  EntityAST,
} from '@evidence-poc/evidence-schema';

import { contractModel, link } from '../../tests/support/contractContexts.js';
import {
  auditContractContextConnectivity,
  auditDomainRoleNaming,
} from './lintRules.js';

const role = (id: string, name: string, label: string): EntityAST => ({
  type: 'entity',
  id,
  key: id,
  category: 'role',
  kind: 'domain',
  name,
  label,
  contextRef: '59aed628-1028-5584-aff4-86f88c4a9149',
});

const resource = (id: string, name: string, label: string): EntityAST => ({
  type: 'entity',
  id,
  key: id,
  category: 'participant',
  kind: 'thing',
  name,
  label,
  contextRef: '59aed628-1028-5584-aff4-86f88c4a9149',
});

const modelWith = (entities: readonly EntityAST[]): DomainModelDocument => ({
  manifest: {
    type: 'fm_model',
    schemaVersion: '9.0',
    id: 'advisory-fixture',
    name: '命名建议样例',
    version: '1.0.0',
    ruleLanguage: 'CEL',
    entryContextRefs: ['59aed628-1028-5584-aff4-86f88c4a9149'],
  },
  entities: [...entities],
  stories: [],
  relationships: [],
  rules: [],
});

describe('auditDomainRoleNaming', () => {
  it('says nothing about a role named after what it does', () => {
    expect(
      auditDomainRoleNaming(
        modelWith([
          role('role.pricer', 'Discount Calculator', '折扣计价器'),
          role('role.auditor', 'Eligibility Reviewer', '资格审核员'),
          resource('thing.tier', 'Tiered Price Calculator', '阶梯价计算器'),
          resource('thing.eligibility', 'Eligibility Checker', '资格检查器'),
        ]),
      ),
    ).toEqual([]);
  });

  it('points at a role named after the work instead of the actor', () => {
    const advisories = auditDomainRoleNaming(
      modelWith([
        role('role.discount', 'Discount Calculator', '折扣算法'),
        resource('thing.price', 'Pricing Calculation', '价格计算'),
      ]),
    );

    expect(advisories.map((advisory) => advisory.entityId)).toEqual([
      'role.discount',
    ]);
    expect(advisories[0]?.suggestion).toBe('折扣计算器');

    for (const advisory of advisories) {
      expect(advisory.code).toBe('ROLE_DOMAIN_NAME_NOT_ANTHROPOMORPHIC');
      expect(advisory.message).toContain(advisory.suggestion);
    }
  });

  it('leaves pre-contract Party Roles and plain things alone', () => {
    expect(
      auditDomainRoleNaming(
        modelWith([
          {
            type: 'entity',
            id: '2a8d52bd-3a76-5cfc-add2-03ddf66ada86',
            key: 'role.inquirer',
            category: 'role',
            kind: 'party',
            name: 'Inquirer',
            label: '询价方',
            contextRef: 'cf6547c6-f88b-5758-ae52-96ef96eaccc6',
          },
          {
            type: 'entity',
            id: '6af58eac-c7ea-5e43-ad82-820a017d0bd8',
            key: 'thing.course',
            category: 'participant',
            kind: 'thing',
            name: 'Course',
            label: '课程',
            contextRef: '59aed628-1028-5584-aff4-86f88c4a9149',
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
        id: 'c700fb78-6a95-5dfa-aeef-537c13801b59',
        key: 'catalog',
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
            key: id,
            name,
            label,
            contextRef: 'c700fb78-6a95-5dfa-aeef-537c13801b59',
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
        id: '996d1987-b6dd-59bd-a595-5b2cdb1a123a',
        key: 'channel',
        name: 'Inquiry',
        label: '询价',
        parentContextRef: 'a',
      },
      {
        type: 'entity',
        category: 'context',
        kind: 'domain',
        id: 'cd8f4493-dcc5-5824-a60d-3d2bce78b5c3',
        key: 'domain',
        name: 'Goods',
        label: '商品目录',
      },
      {
        type: 'entity',
        category: 'participant',
        kind: 'thing',
        id: '7be5ec1c-cca4-5545-a66a-3fd1e4eac0c2',
        key: 'product',
        name: 'Product',
        label: '商品',
        contextRef: 'cd8f4493-dcc5-5824-a60d-3d2bce78b5c3',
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
