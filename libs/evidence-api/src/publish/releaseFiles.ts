import { interactionProjection } from './interactionProjection.js';
import type { EvidenceApiSnapshot } from '../types.js';
import { prettyCanonicalJson as canonicalJson } from '@evidence/schema';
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
    modelId,
    modelName,
    contexts,
    links,
    asyncSeams,
    variationPoints,
    limitations,
  } = bundle;
  return [
    ...split.files,
    {
      path: 'interaction-map.json',
      content: canonicalJson(interactionProjection(bundle)),
    },
    {
      path: 'topology.json',
      content: canonicalJson({
        modelId,
        modelName,
        contexts,
        links,
        asyncSeams,
        variationPoints,
        limitations,
      }),
    },
  ];
}
