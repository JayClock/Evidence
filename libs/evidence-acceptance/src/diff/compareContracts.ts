import {
  assertOpenApiContract,
  hasErrors,
  HYPERMEDIA_MEDIA_TYPES,
  type EvidenceApiSnapshot,
} from '@evidence-poc/evidence-api';
import { OasdiffRunner, type OasdiffComparison } from './oasdiffRunner.js';

export interface ContractComparison extends OasdiffComparison {
  baseModelDigest: string;
  targetModelDigest: string;
}

/** Compare published artefacts at the same capability scope, without re-projecting them. */
export const compareOpenApiContracts = async (
  base: Record<string, unknown>,
  target: Record<string, unknown>,
  runner = new OasdiffRunner(),
): Promise<OasdiffComparison> => {
  await Promise.all([
    assertOpenApiContract(base),
    assertOpenApiContract(target),
  ]);
  return runner.compare(base, target);
};

/** Compares the final contracts, including validated route overlays. */
export const compareContracts = async (
  base: EvidenceApiSnapshot,
  target: EvidenceApiSnapshot,
  runner = new OasdiffRunner(),
): Promise<ContractComparison> => {
  if (base.modelId !== target.modelId)
    throw new Error('API_MODEL_MISMATCH: 不能比较不同模型');
  const diagnostics = [...base.diagnostics, ...target.diagnostics];
  if (hasErrors(diagnostics))
    throw new Error(
      diagnostics.map((item) => `${item.code}: ${item.message}`).join('\n'),
    );
  const comparison = await compareOpenApiContracts(
    { ...base.openapi },
    { ...target.openapi },
    runner,
  );
  if (base.hypermediaFormat !== target.hypermediaFormat) {
    const text = `Hypermedia format changed from ${HYPERMEDIA_MEDIA_TYPES[base.hypermediaFormat]} to ${HYPERMEDIA_MEDIA_TYPES[target.hypermediaFormat]}.`;
    comparison.changes = [
      { id: 'evidence-hypermedia-format-changed', text, level: 3 },
      ...comparison.changes,
    ];
    comparison.hasBreakingChanges = true;
    comparison.changelog = `**${text}**\n\n${comparison.changelog}`;
  }
  return {
    ...comparison,
    baseModelDigest: base.digests.model,
    targetModelDigest: target.digests.model,
  };
};
