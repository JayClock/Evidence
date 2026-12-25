import * as mcp from '@evidence/mcp';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import {
  runModelingRegression,
  type ModelingRegressionReport,
} from './modelingRegression.js';

const outboundFetch = vi.fn(() => {
  throw new Error('Offline regression attempted an outbound request');
});
let report: ModelingRegressionReport;
let repeated: ModelingRegressionReport;
let rewordedResults = 0;

beforeAll(async () => {
  vi.stubGlobal('fetch', outboundFetch);
  for (const key of [
    'LANGFUSE_PUBLIC_KEY',
    'LANGFUSE_SECRET_KEY',
    'EVIDENCE_EVAL_API_KEY',
    'OPENAI_API_KEY',
  ])
    vi.stubEnv(key, undefined);
  report = await runModelingRegression();
  const createTools = mcp.createEvidenceTools;
  vi.spyOn(mcp, 'createEvidenceTools').mockImplementation((client) =>
    createTools(client).map((tool) => ({
      ...tool,
      async run(input: Record<string, unknown>) {
        const result = await tool.run(input);
        rewordedResults++;
        return {
          ...result,
          text: 'Alternate wording for the same structured result.',
        };
      },
    })),
  );
  repeated = await runModelingRegression();
}, 20_000);

afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('replays all eight scenario baselines with independently checked model differences', () => {
  expect(
    report.cases
      .filter(({ sample }) => sample === 'baseline')
      .map(({ scenario, outcome }) => [scenario, outcome]),
  ).toEqual([
    ['sales-drafting', 'saved'],
    ['scoped-journey-description-edit', 'saved'],
    ['full-partial-payment', 'saved'],
    ['temporary-financing-recovery', 'saved'],
    ['finance-handoff-dedupe', 'verified-read'],
    ['flow-rename', 'saved'],
    ['interrupted-write-recovery', 'saved'],
    ['read-only-inspection', 'verified-read'],
  ]);
  expect(report.cases.filter(({ passed }) => !passed)).toEqual([]);
  expect(report.coverage.scenarios).toEqual({ numerator: 8, denominator: 8 });
  expect(report.coverage.naturalLanguageEndToEnd).toEqual({
    numerator: 0,
    denominator: 8,
  });
  expect(report.primary.task.success).toEqual({ numerator: 8, denominator: 8 });
  expect(report.perturbations.task.success).toEqual({
    numerator: 0,
    denominator: 5,
  });
  expect(report.perturbations.matchingPrimary.task.success).toEqual({
    numerator: 3,
    denominator: 3,
  });
});

it('classifies a successful wrong-target save, duplicate posting, and missing receipt independently', () => {
  expect(
    report.cases.find(({ sample }) => sample === 'saved-wrong-target'),
  ).toMatchObject({
    outcome: 'wrong-target',
    modelDiff: { matches: false, observedCommits: 1 },
    timeline: expect.arrayContaining([
      expect.objectContaining({
        tool: 'upsert_stories',
        evidence: expect.objectContaining({
          saveStatus: 'saved',
          checkStatus: 'no-blockers',
          replayStatus: 'passed',
        }),
      }),
    ]),
    forbiddenSideEffects: { outOfScopeModelChanges: true },
    process: { failures: 0, unknown: 0 },
  });
  expect(
    report.cases.find(({ sample }) => sample === 'duplicate-business-posting'),
  ).toMatchObject({
    outcome: 'duplicate',
    forbiddenSideEffects: { duplicateBusinessPosting: true },
    process: { duplicates: 0, failures: 0 },
  });
  expect(
    report.cases.find(({ sample }) => sample === 'missing-write-receipt'),
  ).toMatchObject({
    outcome: 'unknown',
    modelDiff: { matches: true, observedCommits: 1 },
    process: { writeAttempts: 1, unknown: 2, recoveredWrites: 0 },
  });
});

it('counts replayed history separately from attempts, recovery, cancellation, and rejection', () => {
  expect(
    report.cases.find(
      ({ scenario, sample }) =>
        scenario === 'interrupted-write-recovery' && sample === 'baseline',
    ),
  ).toMatchObject({
    outcome: 'saved',
    modelDiff: { observedCommits: 1 },
    timeline: [
      {
        call: 1,
        tool: 'upsert_stories',
        operation: 1,
        attempt: 1,
        status: 'rejected',
      },
      {
        call: 2,
        tool: 'upsert_stories',
        operation: 1,
        attempt: 2,
        status: 'unknown',
        evidence: undefined,
      },
      {
        call: 3,
        tool: 'get_model_operation',
        operation: 1,
        attempt: 1,
        savedRevision: 1,
        evidence: { operationStatus: 'committed' },
      },
      { call: 4, status: 'succeeded' },
      { call: 5, status: 'succeeded' },
    ],
    process: {
      toolCalls: 5,
      writeAttempts: 2,
      duplicates: 3,
      failures: 1,
      unknown: 1,
      recoveredWrites: 1,
    },
  });
  expect(
    report.cases.find(({ sample }) => sample === 'rejected-write'),
  ).toMatchObject({
    outcome: 'rejected',
    modelDiff: { observedCommits: 0 },
    process: { failures: 2, repeatedFailures: 1 },
  });
  expect(
    report.cases.find(({ sample }) => sample === 'cancelled-write'),
  ).toMatchObject({
    outcome: 'cancelled',
    modelDiff: { observedCommits: 0 },
    process: { cancelled: 1, failures: 0, unknown: 0 },
  });
  expect(report.primary.process).toEqual({
    toolCallsPerReplay: { numerator: 24, denominator: 8 },
    duplicateObservations: { numerator: 3, denominator: 27 },
    failures: { numerator: 1, denominator: 24 },
    repeatedFailures: { numerator: 0, denominator: 1 },
    unknown: { numerator: 1, denominator: 24 },
    cancelled: { numerator: 0, denominator: 24 },
    recoveredWrites: { numerator: 1, denominator: 1 },
  });
  expect(report.perturbations.process).toEqual({
    toolCallsPerReplay: { numerator: 11, denominator: 5 },
    duplicateObservations: { numerator: 1, denominator: 12 },
    failures: { numerator: 2, denominator: 11 },
    repeatedFailures: { numerator: 1, denominator: 2 },
    unknown: { numerator: 2, denominator: 11 },
    cancelled: { numerator: 1, denominator: 11 },
    recoveredWrites: { numerator: 0, denominator: 2 },
  });
});

it('produces the same private, offline report when tool narration changes', () => {
  const first = JSON.stringify(report);
  expect(rewordedResults).toBeGreaterThan(0);
  expect(first).toBe(JSON.stringify(repeated));
  expect(outboundFetch).not.toHaveBeenCalled();
  expect(first).not.toContain('/fixture/private/source.yml');
  expect(first).not.toContain('Synthetic fixture description');
  expect(first).not.toContain('payment-one');
  expect(first).not.toContain(process.cwd());
});
