import type { AssertionValueFunctionContext } from 'promptfoo';
import { gradeSensors, type CaseChecks } from '../graders/sensorAssertions.js';
import type { EvidenceMetadata } from './evidenceProvider.js';

/** @public JavaScript assertion entry point loaded by Promptfoo. */
export default function sensorAssert(
  _output: unknown,
  {
    vars,
    providerResponse,
  }: Pick<AssertionValueFunctionContext, 'vars' | 'providerResponse'>,
) {
  const metadata = providerResponse?.metadata;
  if (!metadata?.sensorOutcome || !Array.isArray(metadata.toolCalls))
    return {
      pass: false,
      score: 0,
      reason: 'Missing Evidence provider results',
    };
  const { total, cached = 0 } = providerResponse?.tokenUsage ?? {};
  const uncachedTokens =
    total !== undefined && total > 0 ? total - cached : undefined;
  return gradeSensors(
    metadata as EvidenceMetadata,
    (vars.checks ?? {}) as CaseChecks,
    uncachedTokens,
  );
}
