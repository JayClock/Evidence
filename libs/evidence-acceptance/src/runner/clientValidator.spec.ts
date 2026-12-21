import { expect, it } from 'vitest';
import { digestOf } from '@evidence/model-core';
import {
  buildVerificationPlan,
  readValidationReport,
  readVerificationPlan,
} from '@evidence/acceptance-compiler';
import { clientReport } from './clientValidator.js';
const candidate = {
  source: {
    kind: 'workspace' as const,
    modelId: 'orders',
    modelDigest: digestOf('orders'),
    policyDigest: digestOf('policy'),
  },
  inputDigest: digestOf('interactions'),
};
const selection = ['display', 'action'].map((observationRef, i) => ({
  obligationId: `client-obligation-${String(i).repeat(64)}`,
  sceneId: 'sign',
  occurrence: { flowId: 'order', occurrenceId: 'sign' },
  observationRef,
}));
const client = {
  build: { id: 'purchase', version: '1', digest: digestOf('build') },
  selection,
  bindingDigest: digestOf('binding'),
  specificationDigest: candidate.inputDigest,
};
const target = 'http://localhost:9182';
const authority = {
  candidate,
  authorizedTargets: new Set([target]),
  client,
  executionIdentity: 'available' as const,
};
const plan = buildVerificationPlan(
  {
    candidate,
    client,
    target,
    stage: 'client',
    scope: { selectionDigest: digestOf(selection) },
    policy: { concurrency: 1, strictDrift: true, allowPending: false },
    baselineRequired: false,
  },
  authority,
);
const startedAt = '2026-01-01T00:00:00.000Z';
const observations = selection.map(({ obligationId }) => ({
  obligationId,
  observation: 'passed' as const,
  code: 'MATCHED',
}));

it('preserves unobserved requirements after cancellation and rejects an incomplete completed run', () => {
  const first = observations.slice(0, 1);
  const interrupted = clientReport(
    plan,
    'a',
    startedAt,
    first,
    undefined,
    true,
  );
  expect(interrupted.data).toMatchObject({
    completion: 'aborted',
    conclusion: 'incomplete',
    coverage: { required: 2, executed: 1, passed: 1 },
    disposition: { allowContinue: false },
  });
  expect(interrupted.data.items[1]).toMatchObject({
    observation: 'missing',
    obligationId: selection[1]!.obligationId,
  });
  expect(() => clientReport(plan, 'a', startedAt, first)).toThrow(
    'CLIENT_RECEIPT_SELECTION',
  );
  expect(() =>
    clientReport(plan, 'a', startedAt, [...first, ...first]),
  ).toThrow('CLIENT_RECEIPT_DUPLICATE');
});
it('binds observed client results to the selected application, run and business instance', () => {
  const report = clientReport(plan, 'b', startedAt, observations);
  expect(report.data.conclusion).toBe('passed');
  for (const mutation of [
    { runId: 'a' },
    { executedSide: 'baseline' },
    { occurrence: { flowId: 'other', occurrenceId: 'sign' } },
    { client: undefined },
    ...['buildDigest', 'observationRef', 'sceneId'].map((key) => ({
      client: { ...report.data.evidence[0]!.client, [key]: digestOf('other') },
    })),
  ]) {
    const copy = structuredClone(report);
    Object.assign(copy.data.evidence[0]!, mutation);
    expect(() => readValidationReport(copy, plan)).toThrow(/VALIDATION_REPORT/);
  }
  const lost = structuredClone(report);
  lost.data.evidence.pop();
  lost.data.items.pop();
  expect(() => readValidationReport(lost, plan)).toThrow(
    'VALIDATION_REPORT_OBLIGATION',
  );
  expect(() =>
    readVerificationPlan(plan, {
      ...authority,
      client: { ...client, selection: selection.slice(1) },
    }),
  ).toThrow('VERIFICATION_PLAN_CLIENT');
  expect(() =>
    readValidationReport({ ...report, schemaVersion: 1 }, plan),
  ).toThrow('VALIDATION_REPORT_SHAPE');
});
