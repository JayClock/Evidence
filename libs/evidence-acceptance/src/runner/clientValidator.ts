import {
  buildValidationReport,
  verificationPlanDigest,
  type ValidationItem,
  type ValidationEvidence,
  type VerificationPlan,
  type Validator,
} from '@evidence/acceptance-compiler';
import type { ClientObservation, runClientBrowser } from './clientBrowser.js';

export type BrowserInput = Parameters<typeof runClientBrowser>[0];
export interface ClientBlock {
  code: string;
  reason: string;
  error?: boolean;
}
export function clientReport(
  plan: VerificationPlan,
  runId: string,
  startedAt: string,
  observations: ClientObservation[],
  block?: ClientBlock,
  aborted = false,
) {
  const { selection, build } = plan.data.client!;
  const results = new Map(observations.map((row) => [row.obligationId, row]));
  if (results.size !== observations.length)
    throw Error('CLIENT_RECEIPT_DUPLICATE');
  const evidence: ValidationEvidence[] = [];
  const planDigest = verificationPlanDigest(plan);
  const items: ValidationItem[] = selection.map(
    ({ obligationId, sceneId, observationRef, occurrence }) => {
      const row = results.get(obligationId);
      results.delete(obligationId);
      const base = { taskId: 'client' as const, obligationId, occurrence };
      if (!row || row.observation === 'missing')
        return {
          ...base,
          observation: 'missing',
          code: row?.code ?? block?.code ?? 'CLIENT_UNOBSERVED',
          reason:
            row?.reason ??
            block?.reason ??
            'Client observation was not completed',
        };
      const { observation, code, actual, fields, status } = row;
      const evidenceId = crypto.randomUUID();
      evidence.push({
        ...base,
        runId,
        planDigest,
        evidenceId,
        executedSide: 'candidate',
        observation,
        client: {
          sceneId,
          observationRef,
          buildDigest: build!.digest,
          ...(actual !== undefined && { actual }),
          ...(fields && { fields }),
          ...(status !== undefined && { status }),
        },
      });
      return {
        ...base,
        evidenceId,
        observation,
        code,
        ...(row.reason && { reason: row.reason }),
      };
    },
  );
  if (
    results.size ||
    (!block && !aborted && observations.length !== selection.length)
  )
    throw Error('CLIENT_RECEIPT_SELECTION');
  const passed =
    !block &&
    !aborted &&
    items.length > 0 &&
    items.every((row) => row.observation === 'passed');
  return buildValidationReport(plan, {
    validatorId: 'client.playwright',
    implementationVersion: '1',
    runId,
    startedAt,
    endedAt: new Date().toISOString(),
    completion: block?.error ? 'error' : aborted ? 'aborted' : 'complete',
    items,
    evidence,
    findings: block
      ? [{ code: block.code, reason: block.reason, taskId: 'client' }]
      : [],
    disposition: {
      allowContinue: passed,
      reason:
        block?.reason ??
        (passed
          ? 'Client observations passed'
          : 'Required client observations did not pass'),
    },
  });
}
const capabilities = ['client.request', 'client.value', 'client.availability'];
export const clientValidator: Validator<{
  browser: BrowserInput;
  startedAt: string;
}> = {
  descriptor: {
    kind: 'validator',
    id: 'client.playwright',
    implementationVersion: '1',
    input: { kind: 'ClientObservation' },
    output: { kind: 'ValidationReport' },
    capabilities,
    capabilityEvidence: capabilities.map((capability) => ({
      capability,
      fixtureId: 'browser-purchase',
      fixtureVersion: '1',
    })),
    dependencies: [],
    outputPaths: [],
    stateGroups: ['client-runtime'],
    environments: [
      { kind: 'node', versions: ['runtime'], capabilities: ['playwright'] },
    ],
    requiresAuthorization: true,
  },
  async validate({ browser, startedAt }, context, { plan, runId }) {
    if (
      !plan.data.client ||
      browser.target !== plan.data.target ||
      context.authorization?.scope !== browser.target
    )
      throw Error('CLIENT_TARGET');
    const { runClientBrowser, ClientBrowserError } = await import(
      './clientBrowser.js'
    );
    let rows: ClientObservation[];
    try {
      rows = await runClientBrowser(browser);
    } catch (cause) {
      if (!(cause instanceof ClientBrowserError)) throw cause;
      return clientReport(plan, runId, startedAt, [], {
        code: cause.code,
        reason: 'Cannot establish a verified client session.',
        error: true,
      });
    }
    return clientReport(
      plan,
      runId,
      startedAt,
      rows,
      undefined,
      browser.signal.aborted,
    );
  },
};
