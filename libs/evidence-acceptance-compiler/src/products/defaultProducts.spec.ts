import { requireVerificationProducts } from './verificationProducts.js';
import { describe, expect, it } from 'vitest';
import { digestOf } from '@evidence/model-core';
import {
  defaultProductInventory,
  resolveDefaultProducts,
} from './defaultProducts.js';

import {
  buildVerificationPlan,
  readVerificationPlan,
} from '../verification/verificationPlan.js';

it('rejects a current verifier bound to the wrong production entry', () => {
  const products = structuredClone(defaultProductInventory.products).map(
    (product) =>
      product.id === 'verify.model-check'
        ? {
            ...product,
            implementation: { ...product.implementation, id: 'cli.missing' },
          }
        : product,
  );
  expect(() =>
    requireVerificationProducts(
      'contract',
      products as unknown as Parameters<typeof requireVerificationProducts>[1],
    ),
  ).toThrow(
    'DEFAULT_PRODUCT_REGISTRATION: verify.model-check requires cli.check@1',
  );
});

// The release checklist comes from the delivery and verification requirements.
// Keep it independent of resolver output and registered implementations.
const expected = {
  'openapi.single': 'P2',
  'api.relationships': 'K2.1',
  'delivery.status': 'K2.1',
  'story.reports': 'K2.1',
  'acceptance.plan': 'P2',
  'development.typescript': 'K2.1',
  'development.scenarios': 'K2.1',
  'development.msw': 'K2.1',
  'development.manifest': 'K2.1',
  'bruno.collection': 'K2.1',
  'bruno.handoff': 'P4',
  'implementation.slices': 'P3',
  'implementation.shared': 'P3',
  'implementation.plan': 'C3',
  'acceptance.plan-digests': 'P4',
  'documentation.offline': 'P5',
  'github.native-workflows': 'T1',
  'workspace.index': 'K2.1',
  'workspace.agents': 'K2.1',
  'verify.model-check': 'K2.1',
  'verify.managed-artifacts': 'K2.1',
  'verify.api-compatibility': 'K2.1',
  'verify.acceptance': 'K2.1',
  'verify.contract-fuzz': 'K2.1',
  'verify.implementation-assets': 'P3',
  'verify.report': 'T1',
  'report.json': 'K2.1',
  'report.markdown': 'K2.1',
  'report.junit': 'K2.1',
  'report.terminal': 'K2.1',
  'report.verification.json': 'T1',
  'report.verification.markdown': 'T1',
  'report.verification.junit': 'T1',
  'report.verification.sarif': 'T1',
};

it('freezes the independently maintained product inventory at its cutover boundaries', () => {
  const wire = JSON.parse(JSON.stringify(defaultProductInventory));
  expect(wire).toEqual(defaultProductInventory);
  expect(wire).toMatchObject({
    kind: 'DefaultProductInventory',
    withoutConfig: 'all-applicable',
  });
  const { products } = defaultProductInventory;
  expect(products.map(({ id, cutover }) => [id, cutover])).toEqual(
    Object.entries(expected),
  );
  for (const product of products) {
    expect(product.availability, product.id).toBe('current');
    for (const dependency of product.requires) {
      expect(
        products.some(({ id }) => id === dependency),
        product.id,
      ).toBe(true);
    }
  }
  const byId = new Map(
    resolveDefaultProducts('export').map((product) => [product.id, product]),
  );
  expect(byId.get('openapi.single')?.output).toEqual({
    kind: 'OpenAPI',
    version: '3.1',
  });
  expect(byId.get('implementation.slices')?.implementation).toEqual({
    id: 'implementation-slices',
    version: '2',
  });
  expect(byId.get('implementation.slices')?.output).toEqual({
    kind: 'ImplementationContext',
  });
  expect(
    resolveDefaultProducts('report').find(({ format }) => format === 'sarif')
      ?.output,
  ).toEqual({ kind: 'SARIF', version: '2.1.0' });
  expect(byId.get('openapi.single')?.resources.map(({ path }) => path)).toEqual(
    ['.evidence/delivery/release/openapi.json'],
  );
  expect(byId.get('story.reports')?.resources.map(({ path }) => path)).toEqual([
    '.evidence/stories/stories.json',
    '.evidence/stories/story.md',
    '.evidence/stories/journeys.md',
  ]);
  expect(
    byId.get('workspace.index')?.resources.map(({ path }) => path),
  ).toEqual(['.evidence/markdown.json', '.evidence/INDEX.md']);
  expect(
    byId.get('implementation.slices')?.resources.map(({ path }) => path),
  ).toEqual([
    '.evidence/delivery/implementation/manifest.json',
    '.evidence/delivery/implementation/slices/*.json',
  ]);
  expect(
    byId.get('implementation.shared')?.resources.map(({ path }) => path),
  ).toEqual([
    '.evidence/delivery/implementation/protocol.json',
    '.evidence/delivery/implementation/domain-resources.json',
    '.evidence/delivery/implementation/triage.json',
  ]);
  expect(
    byId.get('documentation.offline')?.resources.map(({ path }) => path),
  ).toEqual([
    '.evidence/delivery/docs/index.html',
    '.evidence/delivery/docs/reference.js',
    '.evidence/delivery/docs/scalar.js',
    '.evidence/delivery/docs/scalar.LICENSE.txt',
  ]);
  expect(
    byId.get('github.native-workflows')?.resources.map(({ path }) => path),
  ).toEqual([
    '.github/workflows/evidence-contract-gate.yml',
    '.github/workflows/evidence-acceptance.yml',
    '.github/workflows/evidence-contract-fuzz.yml',
  ]);
});

const target = 'http://localhost:8310';
const candidate = {
  source: {
    kind: 'workspace',
    modelId: 'fixture-model',
    modelDigest: digestOf('model'),
    policyDigest: digestOf('policy'),
  },
  inputDigest: digestOf('compiled'),
} as const;
const input = {
  candidate,
  baselineRequired: false,
  scope: { selectionDigest: digestOf('selection') },
  policy: { allowPending: false, strictDrift: true, concurrency: 1 },
};
const authority = { candidate, authorizedTargets: new Set([target]) };

const stages = [
  [
    'contract',
    ['model-check', 'managed-artifacts', 'api-compatibility', 'report'],
  ],
  ['acceptance', ['acceptance', 'report']],
  ['regression', ['acceptance', 'report']],
  ['dod', ['acceptance', 'report']],
  ['contract-fuzz', ['contract-fuzz', 'report']],
  ['implementation-assets', ['implementation-assets', 'report']],
] as const;

it.each(stages)(
  'requires the independent task catalogue for %s',
  (stage, expectedTasks) => {
    const verification = buildVerificationPlan({ ...input, stage }, authority);
    expect(verification.data.tasks.map(({ taskId }) => taskId)).toEqual(
      expectedTasks,
    );
    for (const id of expectedTasks) {
      const incomplete = structuredClone(verification);
      incomplete.data.tasks = incomplete.data.tasks.filter(
        ({ taskId }) => taskId !== id,
      );
      expect(() => readVerificationPlan(incomplete, authority), id).toThrow(
        /VERIFICATION_PLAN_(DEPENDENCY|TASK)/,
      );
    }
  },
);

describe('required verification inputs', () => {
  it('distinguishes first release from a missing baseline', () => {
    const first = buildVerificationPlan(
      { ...input, stage: 'contract' },
      authority,
    ).data.tasks[2];
    expect(first).toMatchObject({
      required: false,
      applicability: 'not-applicable',
      reason: 'First release has no baseline',
    });
    const blocked = buildVerificationPlan(
      { ...input, stage: 'contract', baselineRequired: true },
      authority,
    ).data.tasks[2];
    expect(blocked).toMatchObject({
      required: true,
      applicability: 'missing-input',
      reason: 'Required baseline is missing',
      obligations: ['api-compatible'],
    });
  });

  it.each([
    ['managed-artifacts', 'model-check'],
    ['api-compatibility', 'managed-artifacts'],
    ['report', 'model-check'],
    ['report', 'managed-artifacts'],
    ['report', 'api-compatibility'],
  ])('rejects dropping dependency %s → %s', (taskId, dependency) => {
    const broken = structuredClone(
      buildVerificationPlan({ ...input, stage: 'contract' }, authority),
    );
    const task = broken.data.tasks.find((task) => task.taskId === taskId)!;
    expect(task.requires).toContain(dependency);
    task.requires = task.requires.filter((item) => item !== dependency);
    expect(() => readVerificationPlan(broken, authority)).toThrow(
      'VERIFICATION_PLAN_TASK',
    );
  });

  it('rejects a missing execution identity before a validator can run', () => {
    const request = { ...input, stage: 'dod' as const, target };
    const plan = buildVerificationPlan(request, {
      ...authority,
      acceptanceObligations: ['flow/receipt/status'],
      executionIdentity: 'missing',
    });
    expect(plan.data.tasks[0]).toMatchObject({
      applicability: 'missing-input',
      required: true,
      obligations: ['flow/receipt/status'],
    });
    expect(() =>
      readVerificationPlan(plan, {
        ...authority,
        acceptanceObligations: ['flow/receipt/status'],
        executionIdentity: 'missing',
      }),
    ).not.toThrow();
  });

  it('keeps required baseline, authorized target, and identity failures blocking', () => {
    const request = { ...input, stage: 'dod' as const };
    const execution = {
      ...authority,
      acceptanceObligations: ['flow/receipt/status'],
    };
    for (const [plan, reason] of [
      [
        buildVerificationPlan(
          { ...request, baselineRequired: true, target },
          execution,
        ),
        'Required baseline is missing',
      ],
      [
        buildVerificationPlan(request, execution),
        'Authorized target is missing',
      ],
      [
        buildVerificationPlan(
          { ...request, target },
          { ...execution, executionIdentity: 'missing' },
        ),
        'Required execution identity is missing',
      ],
    ] as const) {
      expect(plan.data.tasks[0]).toMatchObject({
        required: true,
        applicability: 'missing-input',
        reason,
        obligations: ['flow/receipt/status'],
      });
    }
    expect(() =>
      buildVerificationPlan(
        { ...request, target },
        { ...execution, authorizedTargets: new Set() },
      ),
    ).toThrow('VERIFICATION_PLAN_TARGET');
    expect(
      buildVerificationPlan(
        { ...request, target },
        { ...execution, executionIdentity: 'available' },
      ).data.tasks[0],
    ).toMatchObject({
      inputs: ['candidate', 'target', 'identity'],
      applicability: 'applicable',
      required: true,
    });
  });
});
