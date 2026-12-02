import { fileURLToPath } from 'node:url';

import {
  modelDigestOf,
  readModelRoot,
  readModelRootBytes,
} from '../../tests/support/modelRoot.js';
import { buildFmCheckReport, FM_CHECK_VERSION } from './fmCheck.js';
import { digestOf } from './modelDigest.js';
import { analyzeTraceability } from './traceability.js';

const fixture = (name: string, models = true): string =>
  fileURLToPath(
    new URL(
      `../../tests/fixtures/${models ? 'models/' : ''}${name}`,
      import.meta.url,
    ),
  );

const check = async (
  name: string,
  options: {
    scopeRefs?: readonly string[];
    currentDigest?: () => string;
    models?: boolean;
  } = {},
) => {
  const root = fixture(name, options.models ?? true);
  const { document: modelDocument, issues } = await readModelRoot(root);
  const bytes = await readModelRootBytes(root);

  return buildFmCheckReport({
    model: modelDocument,
    sourceIssues: issues.map((issue) => `${issue.path}: ${issue.message}`),
    modelDigest: modelDigestOf(
      bytes.map((file) => ({ path: file.path, content: file.bytes })),
    ),
    ...(options.scopeRefs === undefined
      ? {}
      : { scopeRefs: options.scopeRefs }),
    ...(options.currentDigest === undefined
      ? {}
      : { currentDigest: options.currentDigest }),
  });
};

describe('buildFmCheckReport', () => {
  it('reports consistency only when no scope is asked for', async () => {
    const { report } = await check('valid-traceable-subscription');

    expect(report).toMatchObject({
      checkVersion: FM_CHECK_VERSION,
      valid: true,
      consistent: true,
      complete: null,
      scopeRefs: [],
      contextRefs: [],
      gaps: [],
      humanConfirmation: 'not-asserted-by-machine',
      inputChanged: false,
      modelValidated: true,
      testExampleCount: 0,
      errors: [],
      advisories: [],
    });
    expect(report.modelDigest).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  it('carries naming advice without changing the verdict', async () => {
    const { document: modelDocument } = await readModelRoot(
      fixture('valid-traceable-subscription'),
    );
    const model = structuredClone(modelDocument);

    model.entities.push({
      type: 'entity',
      id: 'ac90415c-97ba-5cad-a166-e371c4a0d3c4',
      key: 'role.pricing',
      category: 'role',
      kind: 'domain',
      name: 'Discount Calculation',
      label: '折扣算法',
      contextRef: '0491fad7-3412-5f55-a158-8d04feada51b',
    });

    const { report } = buildFmCheckReport({ model });

    expect(report.consistent).toBe(true);
    expect(report.advisories).toEqual([
      expect.objectContaining({
        code: 'ROLE_DOMAIN_NAME_NOT_ANTHROPOMORPHIC',
        entityId: 'ac90415c-97ba-5cad-a166-e371c4a0d3c4',
      }),
    ]);
  });

  it('reports scope completeness against the pinned digest and summary', async () => {
    const { report } = await check('valid-traceable-subscription', {
      scopeRefs: ['0491fad7-3412-5f55-a158-8d04feada51b'],
    });

    // Pinned values for `--scope context.content-subscription`: the digest and
    // the summary are report contract, so they must not drift.
    expect(report).toMatchObject({
      valid: true,
      consistent: true,
      complete: true,
      scopeRefs: ['0491fad7-3412-5f55-a158-8d04feada51b'],
      contextRefs: [
        'c9b10ed5-47eb-5045-bdf7-2c93e0a08f48',
        '0491fad7-3412-5f55-a158-8d04feada51b',
      ],
      gaps: [],
      testExampleCount: 0,
      errors: [],
    });
    expect(report).not.toHaveProperty('scenarioResults');
    expect(report).not.toHaveProperty('simulationPassed');
  });

  it('reports isolated contracts across the full model without blocking a complete scope', async () => {
    const { document: model } = await readModelRoot(
      fixture('valid-traceable-subscription'),
    );
    model.entities.push({
      type: 'entity',
      category: 'context',
      kind: 'contract',
      id: '11dbb0c9-49b5-5d7f-a78b-1d32cdd0fbe5',
      key: 'context.other',
      name: 'Independent Agreement',
      label: '独立合同',
    });
    const { report } = buildFmCheckReport({
      model,
      scopeRefs: ['0491fad7-3412-5f55-a158-8d04feada51b'],
    });
    expect(report).toMatchObject({
      checkVersion: 6,
      valid: true,
      consistent: true,
      complete: true,
      errors: [],
      gaps: [],
      advisories: [
        {
          code: 'CONTRACT_CONTEXT_ISOLATED',
          entityId: '0491fad7-3412-5f55-a158-8d04feada51b',
        },
        {
          code: 'CONTRACT_CONTEXT_ISOLATED',
          entityId: '11dbb0c9-49b5-5d7f-a78b-1d32cdd0fbe5',
        },
      ],
    });
  });

  it('marks the conclusion stale when the sources change during the check', async () => {
    const { report } = await check('valid-traceable-subscription', {
      scopeRefs: ['0491fad7-3412-5f55-a158-8d04feada51b'],
      currentDigest: () => 'sha256:changed',
    });

    expect(report.inputChanged).toBe(true);
    expect(report.consistent).toBe(false);
    expect(report.valid).toBe(false);
    expect(report.complete).toBe(false);
    expect(report.errors).toEqual(['Model inputs changed during validation']);
  });

  it('refuses a scope that is not an independent Context', async () => {
    const { report } = await check('valid-traceable-subscription', {
      scopeRefs: ['e876e26e-25ef-5088-93cf-2723526560f9'],
    });

    expect(report.valid).toBe(false);
    expect(report.errors).toEqual([
      "scope 'request.content-payment' must be an independent Context, not a fulfillment slice",
    ]);
    expect(report.contextRefs).toEqual([]);
  });

  it('keeps a Contract Context without its primary Fulfillment as a gap', async () => {
    const { report } = await check('invalid-missing-confirmation', {
      models: false,
    });

    expect(report.consistent).toBe(true);
    expect(report.gaps).toEqual([
      'request.content-payment: must be associated with at least one Fulfillment Confirmation or Evidence Role',
      "context.content-subscription: primary Fulfillments must cover both Contract Parties; Party Role 'role.subscriber' is not the right holder of any Fulfillment Request",
    ]);
    expect(report.valid).toBe(true);
    expect(report).not.toHaveProperty('simulationPassed');
  });
});

describe('modelDigestOf', () => {
  it('is independent of file order and content changes', () => {
    const a = modelDigestOf([
      { path: 'model.json', content: '{"id":"m"}' },
      { path: 'entities/e.json', content: '{"id":"e"}' },
    ]);
    const b = modelDigestOf([
      { path: 'entities/e.json', content: '{"id":"e"}' },
      { path: 'model.json', content: '{"id":"m"}' },
    ]);

    expect(a).toBe(b);
    expect(a).not.toBe(
      modelDigestOf([{ path: 'model.json', content: '{"id":"other"}' }]),
    );
    expect(digestOf(a)).toMatch(/^sha256:/);
  });
});

describe('analyzeTraceability', () => {
  it('builds lineage nodes and constraints for the golden fixture', async () => {
    const { document: modelDocument } = await readModelRoot(
      fixture('valid-traceable-subscription'),
    );
    const { document, errors } = analyzeTraceability(modelDocument);

    expect(errors).toEqual([]);
    const paths = document.nodes.map((node) => node.path);

    expect(paths).toContain('e876e26e-25ef-5088-93cf-2723526560f9#expired_at');
    expect(
      document.nodes.find(
        (node) =>
          node.path === 'e876e26e-25ef-5088-93cf-2723526560f9#expired_at',
      ),
    ).toMatchObject({
      origin: 'derived',
      derivedByRuleRef: 'rule.payment-deadline',
    });
    expect(document.edges).toEqual(
      expect.arrayContaining([
        {
          source: 'd2b05d89-6262-5d0b-8be7-a9e61cf6600b#price_minor_units',
          target: 'e876e26e-25ef-5088-93cf-2723526560f9#requested_minor_units',
          ruleRef: 'rule.payment-request-amount',
        },
      ]),
    );
  });

  it('rejects a collection binding read without a macro', async () => {
    const { document: modelDocument } = await readModelRoot(
      fixture('valid-traceable-subscription'),
    );
    const broken = {
      ...modelDocument,
      rules: modelDocument.rules.map((rule) =>
        rule.id === 'rule.content-payment-completed'
          ? { ...rule, expression: 'confirmations.confirmed_at' }
          : rule,
      ),
    };

    expect(analyzeTraceability(broken).errors).toEqual(
      expect.arrayContaining([
        "rule.content-payment-completed: many binding 'confirmations' must be accessed through a CEL collection macro",
      ]),
    );
  });

  it('rejects a read of an attribute the entity does not model', async () => {
    const { document: modelDocument } = await readModelRoot(
      fixture('valid-traceable-subscription'),
    );
    const broken = {
      ...modelDocument,
      rules: modelDocument.rules.map((rule) =>
        rule.id === 'rule.payment-matches-request'
          ? {
              ...rule,
              expression:
                'payment.unknown_attribute == request.requested_minor_units',
            }
          : rule,
      ),
    };

    expect(analyzeTraceability(broken).errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining(
          "reads unknown attribute 'confirmation.content-payment#unknown_attribute'",
        ),
      ]),
    );
  });
});
