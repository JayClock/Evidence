import type { EvidenceApiSnapshot } from '../types.js';
import { prettyCanonicalJson as canonicalJson } from '@evidence-poc/evidence-schema';
import {
  splitOpenApiContract,
  type SplitOpenApiContract,
  type DeliveryFile,
} from '../openapi/splitContract.js';

/** Publish one contract graph and its logical business topology. */
export function releaseFilesOf(
  bundle: EvidenceApiSnapshot,
  split: SplitOpenApiContract = splitOpenApiContract(bundle.openapi),
): DeliveryFile[] {
  const {
    schemaVersion,
    modelId,
    modelName,
    modelVersion,
    contexts,
    links,
    asyncSeams,
    variationPoints,
    limitations,
  } = bundle;
  return [
    ...split.files,
    {
      path: 'topology.json',
      content: canonicalJson({
        schemaVersion,
        modelId,
        modelName,
        modelVersion,
        contexts,
        links,
        asyncSeams,
        variationPoints,
        limitations,
      }),
    },
  ];
}
