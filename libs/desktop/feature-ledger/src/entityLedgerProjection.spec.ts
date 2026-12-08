import { describe, expect, it } from 'vitest';

import type { DiagnosticIndex } from '@evidence-poc/evidence-agent-sensors/browser';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
import type {
  DomainModelDocument,
  RuleAST,
} from '@evidence-poc/evidence-schema';
import {
  createDomainGraph,
  type LedgerRoute,
} from '@evidence-poc/evidence-model-core';

import {
  countLedgerCategories,
  filterEntityLedger,
  projectEntityLedger as projectRows,
} from './entityLedgerProjection';

const projectEntityLedger = (
  model: DomainModelDocument,
  diagnostics: DiagnosticIndex | null,
  routes?: readonly LedgerRoute[],
) => projectRows(createDomainGraph(model), diagnostics, routes);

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

const rowIds = (rows: ReturnType<typeof projectEntityLedger>) =>
  rows.map(({ id }) => id);

describe('entity ledger projection', () => {
  it('projects only business entities and counts fields, categories and context references', () => {
    const model = fixture();
    const rows = projectEntityLedger(model, null);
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
      missing_source: 8,
      bound_route: 0,
    });
  });

  it('indexes all actual invariants once per bound entity and ignores other rule kinds', () => {
    const rows = projectEntityLedger(fixture(), null);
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
    const rows = projectEntityLedger(fixture(), null);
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
    for (const entity of model.entities) {
      entity.sourceSnippet = {
        text:
          entity.id === '9f790b4d-f91f-59f1-afa0-5408679f49dd'
            ? '  '
            : '约定条款',
        locator: '第 1 条',
      };
    }
    const rows = projectEntityLedger(model, null, [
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
      missing_source: 1,
      bound_route: 1,
    });
    for (const category of [
      'evidence',
      'missing_source',
      'bound_route',
    ] as const) {
      expect(
        rowIds(filterEntityLedger(rows, category, ' post /ORDERS ')),
      ).toEqual(['9f790b4d-f91f-59f1-afa0-5408679f49dd']);
    }
    expect(rowIds(filterEntityLedger(rows, 'missing_source', ''))).toEqual([
      '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    ]);
    expect(
      rowIds(filterEntityLedger(rows, 'bound_route', '/receipts')),
    ).toEqual(['9f790b4d-f91f-59f1-afa0-5408679f49dd']);
  });

  it('distinguishes an unverified revision from a scan with no findings and preserves diagnostic severity', () => {
    const model = fixture();
    expect(
      projectEntityLedger(model, null).every(
        ({ gate }) => gate === 'unchecked',
      ),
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
    expect(projectEntityLedger(model, diagnostics)).toEqual(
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
  });
});
