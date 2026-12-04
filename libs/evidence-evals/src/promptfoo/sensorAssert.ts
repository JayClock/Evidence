import type { AssertionValueFunctionContext } from 'promptfoo';
import { gradeSensors, type CaseChecks } from '../graders/sensorAssertions.js';
import type { EvidenceMetadata } from './evidenceProvider.js';

/** @public JavaScript assertion entry point loaded by Promptfoo. */
export default function sensorAssert(
  _output: unknown,
  { vars, providerResponse }: AssertionValueFunctionContext,
) {
  const metadata = providerResponse?.metadata;
  if (!metadata?.sensorOutcome || !Array.isArray(metadata.toolCalls))
    return {
      pass: false,
      score: 0,
      reason: 'Missing Evidence provider results',
    };
  return gradeSensors(
    metadata as EvidenceMetadata,
    (vars.checks ?? {}) as CaseChecks,
    providerResponse?.tokenUsage?.total,
  );
}
