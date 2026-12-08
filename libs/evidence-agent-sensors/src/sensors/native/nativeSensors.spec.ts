import { loadModelFromDocument } from '@evidence-poc/evidence-api';
import { buildFmCheckReport } from '@evidence-poc/evidence-model-core';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence-poc/evidence-model-core/testing';
import { fileURLToPath } from 'node:url';

import { runNativeKeyDataAudit } from './nativeKeyDataAudit.js';
import {
  loadModelSources,
  modelSourcesFromDocument,
  runNativeFmCheck,
} from './modelSources.js';
import { runNativeSensors } from './nativeSensors.js';
import { checkNativeStageGate } from './nativeStageGate.js';

const fixture = (path: string): string =>
  fileURLToPath(
    new URL(
      `../../../../evidence-model-core/tests/fixtures/${path}`,
      import.meta.url,
    ),
  );

const golden = fixture('models/valid-traceable-subscription');

describe('loadModelSources', () => {
  it('reads the model, the suite and a digest in one pass', async () => {
    const sources = await loadModelSources(golden);

    expect(sources.sourceIssues).toEqual([]);
    expect(sources.model.manifest.id).toBe('traceable-subscription');
    expect(sources).not.toHaveProperty('suite');
    expect(await sources.rereadDigest()).toBe(sources.digest);
  });

  it('requires a directory for model sources', async () => {
    await expect(
      loadModelSources(`${golden}/model.json`),
    ).rejects.toMatchObject({
      code: 'ENOTDIR',
    });
  });
});

describe('modelSourcesFromDocument', () => {
  it('shares the digest of an in-memory model with the FM check and API index', async () => {
    const model = createProcurementModel();
    model.stories.push(createPaymentStory());
    const sources = modelSourcesFromDocument(model);
    const { report } = buildFmCheckReport({ model });
    const { index } = loadModelFromDocument(model, { checkReport: report });

    expect(sources.digest).toBe(report.modelDigest);
    expect(await sources.rereadDigest()).toBe(report.modelDigest);
    expect(index?.modelDigest).toBe(report.modelDigest);
  });
});

describe('runNativeFmCheck', () => {
  it('matches the pinned report for the golden fixture', async () => {
    const sources = await loadModelSources(golden);
    const { report } = await runNativeFmCheck(sources, {
      scopeRefs: ['96f16a76-8ee3-583d-a94a-b482dd97066e'],
    });

    expect(report).toMatchObject({
      checkVersion: 6,
      valid: true,
      consistent: true,
      complete: true,
      gaps: [],
      inputChanged: false,
    });
    expect(report.modelDigest).toMatch(/^sha256:[a-f0-9]{64}$/);
    expect(report).not.toHaveProperty('simulationPassed');
  });
});

describe('runNativeKeyDataAudit', () => {
  it('classifies key data as the pinned ledger does', async () => {
    const sources = await loadModelSources(golden);
    const { traceability } = await runNativeFmCheck(sources, {
      detectInputChange: false,
    });
    const report = runNativeKeyDataAudit(sources.model, traceability);

    expect(report).toEqual({
      checkVersion: 1,
      valid: true,
      modelId: 'traceable-subscription',
      keyDataCount: 14,
      counts: {
        'contract-term': 3,
        derived: 3,
        'needs-decision': 1,
        'request-input': 2,
        'result-fact': 5,
      },
      needsDecision: [
        {
          contextRef: '96f16a76-8ee3-583d-a94a-b482dd97066e',
          meaning: '订阅期内的访问时段截止时间',
          path: 'f45d9ede-da69-50d9-82be-d21d4b6e70e7#expired_at',
          valueType: 'timestamp',
        },
      ],
      derived: [
        {
          path: 'b86e524f-0b1c-5b11-869f-565831880bf2#currency',
          ruleRef: 'rule.payment-request-currency',
          sources: ['684e5969-7fb9-5fed-8a33-9ce5a354c6f9#currency'],
        },
        {
          path: 'b86e524f-0b1c-5b11-869f-565831880bf2#expired_at',
          ruleRef: 'rule.payment-deadline',
          sources: ['b86e524f-0b1c-5b11-869f-565831880bf2#started_at'],
        },
        {
          path: 'b86e524f-0b1c-5b11-869f-565831880bf2#requested_minor_units',
          ruleRef: 'rule.payment-request-amount',
          sources: ['684e5969-7fb9-5fed-8a33-9ce5a354c6f9#price_minor_units'],
        },
      ],
      note: 'needsDecision 是待决清单，不是错误：每项须给出提供方结论（合同参数、前序凭证属性或请求形成事实），或补派生规则。',
    });
  });
});

describe('checkNativeStageGate', () => {
  const scopes = ['96f16a76-8ee3-583d-a94a-b482dd97066e'];

  it('opens for a checked scope the saved report covers', async () => {
    const sources = await loadModelSources(golden);
    const { report } = await runNativeFmCheck(sources, { scopeRefs: scopes });
    const gate = checkNativeStageGate({
      target: 'api',
      fmCheck: report,
      scopes,
    });

    expect(gate).toMatchObject({
      passed: true,
      target: 'api',
      scopeRefs: scopes,
      errors: [],
    });
  });

  it('stays shut when the report does not cover the requested scope', async () => {
    const sources = await loadModelSources(golden);
    const { report } = await runNativeFmCheck(sources, { scopeRefs: scopes });
    const gate = checkNativeStageGate({
      target: 'api',
      fmCheck: report,
      scopes: ['context.something-else'],
    });

    expect(gate.passed).toBe(false);
    expect(gate.errors).toEqual([
      "FM check does not cover scope 'context.something-else'",
    ]);
  });

  it('refuses an unbounded model and a stale report', async () => {
    const sources = await loadModelSources(golden);
    const { report } = await runNativeFmCheck(sources, {
      scopeRefs: scopes,
      detectInputChange: false,
    });

    expect(
      checkNativeStageGate({
        target: 'api',
        fmCheck: { ...report, inputChanged: true },
        scopes,
      }).errors,
    ).toEqual(
      expect.arrayContaining([
        'FM inputs changed after the check; the evidence is stale',
      ]),
    );

    const unbounded = checkNativeStageGate({
      target: 'api',
      fmCheck: { ...report, checkVersion: 4 },
      scopes: [],
    });

    expect(unbounded.passed).toBe(false);
    expect(unbounded.errors).toEqual(
      expect.arrayContaining([
        'no scope supplied; downstream never consumes an unbounded model',
        'FM check contract is not version 6: 4',
      ]),
    );
  });
});

describe('runNativeSensors', () => {
  it.each(['draft', 'release'] as const)(
    'includes non-blocking coverage notices in %s mode',
    async (apiMode) => {
      const { model: document } = await loadModelSources(golden);
      const subjectRef = document.entities.find(
        ({ category, kind }) => category === 'evidence' && kind === 'contract',
      )!.id;
      document.rules.push({
        ...document.rules[0]!,
        id: 'rule.signing-guard',
        kind: 'precondition',
        bindings: {},
        expression: 'true',
        trigger: { event: 'before_emit', subjectRef },
      });
      const { report } = await runNativeSensors({
        modelRoot: golden,
        document,
        apiMode,
      });
      expect(
        report,
        JSON.stringify(
          report.issues.filter(({ severity }) => severity === 'block'),
        ),
      ).toMatchObject({
        passed: true,
        canPreviewApi: true,
        blockCount: 0,
      });
      expect(report.issues).toContainEqual(
        expect.objectContaining({
          source: 'audit_negative_coverage',
          severity: 'info',
          code: 'NEGATIVE_GUARD_UNCOVERED',
          targetNodeId: subjectRef,
        }),
      );
    },
  );

  it('preserves authored story and step IDs and the invalid field in the agent report', async () => {
    const document = createProcurementModel();
    const story = createPaymentStory();
    story.steps[0].values.quantity = 'unknown';
    document.stories.push(story);
    const { report } = await runNativeSensors({ modelRoot: golden, document });
    expect(report.issues).toContainEqual(
      expect.objectContaining({
        code: 'FM_INCONSISTENT',
        message: expect.stringMatching(
          /payment#sign .*steps\[0\]\.values\.quantity/,
        ),
      }),
    );
  });

  it('folds every native report into one verdict', async () => {
    const outcome = await runNativeSensors({
      modelRoot: golden,
      scopeRefs: ['96f16a76-8ee3-583d-a94a-b482dd97066e'],
    });

    expect(outcome.report.passed).toBe(true);
    expect(outcome.report.blockCount).toBe(0);
    expect(outcome.report.unavailableSensors).toEqual([]);
    expect(outcome.report.keyDataSummary).toMatchObject({
      totalItems: 14,
      decisionOwedCount: 1,
      resolvedCount: 13,
    });
    expect(outcome).not.toHaveProperty('scenarioResults');
  });
});
