import { assert, describe, expect, it } from 'vitest';

import { createDesktopFixture } from '@evidence/desktop-testing';
import { storyFlow } from '@evidence/desktop-testing/story';
import type { DomainModelDocument, RuleAST } from '@evidence/schema';
import {
  createDomainGraph,
  type DiagnosticIndex,
  type FlowScenarioTrace,
} from '@evidence/model-core';

import { serializeLedgerCsv } from './domainLedgerCsv';
import {
  countLedgerCategories,
  filterEntityLedger,
  projectObjectRows,
  type LedgerRoute,
} from './entityLedgerProjection';
import {
  indexGlossaryOccurrences,
  indexGlossaryRoutes,
  projectGlossary,
} from './glossaryProjection';

const projectRows = (
  model: DomainModelDocument,
  diagnostics: DiagnosticIndex | null,
  routes?: readonly LedgerRoute[],
  flows: readonly FlowScenarioTrace[] = [],
) => {
  const graph = createDomainGraph(model);
  return projectObjectRows(
    graph,
    diagnostics,
    projectGlossary(graph).objects,
    indexGlossaryOccurrences(graph, flows),
    indexGlossaryRoutes(routes),
  );
};

const invariant: RuleAST = {
  type: 'rule',
  kind: 'invariant',
  trigger: {
    event: 'on_emit',
    subjectRef: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
  },
  id: 'rule.contract-date',
  label: '合同时间',
  description: '检查签署时间',
  contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
  resultType: 'bool',
  bindings: {
    contract: { ref: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a' },
    copy: { ref: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a' },
    request: { ref: '9f790b4d-f91f-59f1-afa0-5408679f49dd' },
    limit: { type: 'timestamp' },
  },
  expression: 'contract.signed_at < limit',
};

const fixture = () => {
  const model = createDesktopFixture();
  model.rules.push(
    {
      ...invariant,
      id: 'rule.before-signing',
      kind: 'precondition',
      trigger: {
        event: 'before_emit',
        subjectRef: invariant.trigger!.subjectRef,
      },
    },
    invariant,
    {
      ...invariant,
      id: 'rule.second',
      expression: 'request.started_at < limit',
    },
  );
  return model;
};

const rowIds = (rows: readonly { id: string }[]) => rows.map(({ id }) => id);

describe('entity ledger projection', () => {
  it('projects only business entities and counts fields, categories and context references', () => {
    const model = fixture();
    const rows = projectRows(model, null);
    expect(rowIds(rows)).toEqual(
      model.entities
        .filter(({ category }) => category !== 'context')
        .map(({ id }) => id),
    );
    expect(rows).toContainEqual(
      expect.objectContaining({
        id: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
        contextId: 'e0d0675e-06b3-5915-af89-0107287723fe',
        fieldCount: 1,
      }),
    );
    expect(rows).toContainEqual(
      expect.objectContaining({
        category: 'participant',
        contextId: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
        contextLabel: '商品目录',
      }),
    );
    expect(countLedgerCategories(rows)).toEqual({
      all: 8,
      evidence: 3,
      bound_route: 0,
    });
  });

  it('indexes all actual invariants once per bound entity and ignores other rule kinds', () => {
    const rows = projectRows(fixture(), null);
    expect(
      rows
        .find(({ id }) => id === '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a')
        ?.invariants.map(({ id }) => id),
    ).toEqual(['rule.contract-date', 'rule.second']);
    expect(
      rows.find(({ id }) => id === '9f790b4d-f91f-59f1-afa0-5408679f49dd')
        ?.invariants,
    ).toHaveLength(2);
    expect(
      rows.find(({ category }) => category === 'participant')?.invariants,
    ).toEqual([]);
  });

  it('combines category and case-insensitive searches over IDs, labels, context and all CEL rules', () => {
    const rows = projectRows(fixture(), null);
    expect(
      rowIds(filterEntityLedger(rows, 'evidence', ' STARTED_AT < ')),
    ).toEqual([
      '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
      '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    ]);
    expect(rowIds(filterEntityLedger(rows, 'all', 'rule.second'))).toEqual([
      '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
      '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    ]);
    expect(rowIds(filterEntityLedger(rows, 'all', ' 采购协议 '))).toEqual([
      '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
    ]);
    expect(
      filterEntityLedger(rows, 'all', ' PROCUREMENT CONTRACT '),
    ).toMatchObject([
      { id: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a', label: '采购协议' },
    ]);
  });

  it('counts overlapping governance views per object and searches bound routes across all columns', () => {
    const model = fixture();
    const rows = projectRows(model, null, [
      {
        entityRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
        method: 'POST',
        path: '/orders',
      },
      {
        entityRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
        method: 'GET',
        path: '/receipts',
      },
    ]);
    expect(countLedgerCategories(rows)).toEqual({
      all: 8,
      evidence: 3,
      bound_route: 1,
    });
    for (const category of ['evidence', 'bound_route'] as const) {
      expect(
        rowIds(filterEntityLedger(rows, category, ' post /ORDERS ')),
      ).toEqual(['9f790b4d-f91f-59f1-afa0-5408679f49dd']);
    }
    expect(
      rowIds(filterEntityLedger(rows, 'bound_route', '/receipts')),
    ).toEqual(['9f790b4d-f91f-59f1-afa0-5408679f49dd']);
  });

  it('finds field names, context names and exact story instances without adding context rows', () => {
    const model = fixture();
    const contract = model.entities.find(
      ({ key }) => key === 'evidence.contract',
    )!;
    if (!('contextRef' in contract))
      throw new Error('Missing contract context');
    const context = model.entities.find(
      ({ id }) => id === contract.contextRef,
    )!;
    const field = contract.attributes![0]!;
    field.name = 'signedAt_Governance';
    field.label = '履约审签日期';
    const flow = storyFlow();
    const rows = projectRows(
      model,
      null,
      [],
      [
        {
          ...flow,
          flowTitle: '春季直接签约',
          steps: [
            {
              ...flow.steps[0]!,
              entityId: contract.id,
              instanceLabel: '春季首幕',
              narration: '合同现场审签',
            },
          ],
        },
      ],
    );
    for (const query of [
      'SIGNEDAT_governance',
      '履约审签日期',
      '春季直接签约',
      '春季首幕',
      '合同现场审签',
    ]) {
      expect(rowIds(filterEntityLedger(rows, 'evidence', query))).toEqual([
        contract.id,
      ]);
    }
    expect(rowIds(filterEntityLedger(rows, 'all', context.name))).toContain(
      contract.id,
    );
    expect(rowIds(rows)).not.toContain(context.id);
  });

  it('distinguishes an unverified revision from a scan with no findings and preserves diagnostic severity', () => {
    const model = fixture();
    expect(
      projectRows(model, null).every(({ gate }) => gate === 'unchecked'),
    ).toBe(true);
    const diagnostics: DiagnosticIndex = new Map([
      [
        '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
        { severity: 'block', issues: [] },
      ],
      [
        '9f790b4d-f91f-59f1-afa0-5408679f49dd',
        { severity: 'warn', issues: [] },
      ],
      [
        'e0d0675e-06b3-5915-af89-0107287723fe',
        { severity: 'block', issues: [] },
      ],
    ]);
    expect(projectRows(model, diagnostics)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
          gate: 'block',
        }),
        expect.objectContaining({
          id: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
          gate: 'warn',
        }),
        expect.objectContaining({ category: 'participant', gate: 'clear' }),
      ]),
    );
    expect(
      projectRows(model, null).find(
        ({ id }) => id === '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
      )?.gate,
    ).toBe('unchecked');
  });

  it('preserves display values and CSV column order across multiple routes and role formats', () => {
    const model = fixture();
    const contract = model.entities.find(
      ({ key }) => key === 'evidence.contract',
    );
    const request = model.entities.find(
      ({ key }) => key === 'evidence.request',
    );
    const confirmation = model.entities.find(
      ({ key }) => key === 'evidence.confirmation',
    );
    const field = contract?.attributes?.[0];
    assert(contract?.category === 'evidence' && contract.roleRefs && field);
    assert(request?.category === 'evidence');
    assert(confirmation?.category === 'evidence');
    contract.roleRefs = ['missing-role', ...contract.roleRefs];
    contract.responsibleRoleRef = request.responsibleRoleRef;
    field.derivedByRuleRef = 'rule.derive-signature';
    request.contextRef = 'missing-context';
    Reflect.deleteProperty(confirmation, 'contextRef');
    confirmation.roleRefs = [];

    const diagnostics: DiagnosticIndex = new Map([
      [contract.id, { severity: 'info', issues: [] }],
    ]);
    const rows = projectRows(model, diagnostics, [
      { entityRef: contract.id, method: 'GET', path: '/agreements' },
      { entityRef: request.id, method: 'POST', path: '/requests' },
      { entityRef: contract.id, method: 'PUT', path: '/agreements/{id}' },
    ]);
    expect(filterEntityLedger(rows, 'bound_route', '采购方')).toMatchObject([
      { id: contract.id, responsible: '采购方、供应方' },
    ]);
    const evidenceRows = filterEntityLedger(rows, 'evidence', '');
    expect(evidenceRows).toMatchObject([
      {
        id: contract.id,
        routes: ['GET /agreements', 'PUT /agreements/{id}'],
        fieldCount: 1,
        derivedCount: 1,
        gate: 'info',
      },
      {
        id: request.id,
        contextId: 'missing-context',
        contextLabel: null,
        responsible: '供应方',
      },
      {
        id: confirmation.id,
        contextId: null,
        contextLabel: null,
        responsible: '',
      },
    ]);
    expect(serializeLedgerCsv(evidenceRows)).toBe(
      '\uFEFF"实体标识 (ID)","中文名称 / 分类","所属上下文 (Context)","字段数","业务不变量 (CEL 规则)","门禁状态","英文名","责任方","派生字段数","关联接口"\r\n' +
        '"35f8cb1d-50ea-5a11-a3d0-20b967bfd12a","采购协议 · Evidence","e0d0675e-06b3-5915-af89-0107287723fe","1","contract.signed_at < limit\nrequest.started_at < limit","信息","Procurement Contract","采购方、供应方","1","GET /agreements\nPUT /agreements/{id}"\r\n' +
        '"9f790b4d-f91f-59f1-afa0-5408679f49dd","交付请求 · Evidence","missing-context","2","contract.signed_at < limit\nrequest.started_at < limit","通过","Delivery Request","供应方","0","POST /requests"\r\n' +
        '"6f95bdde-3c9e-530c-a110-0eb3b699638a","交付确认 · Evidence","","1","","通过","Delivery Confirmation","","0",""\r\n',
    );
  });
});
