import { interactionProjection } from './interactionProjection.js';
import type { EvidenceApiSnapshot } from '../types.js';
import { prettyCanonicalJson as canonicalJson } from '@evidence/schema';
import { openApiFile, type DeliveryFile } from '../openapi/contractDocument.js';

export function releaseTopologyFile(bundle: EvidenceApiSnapshot): DeliveryFile {
  const {
    modelId,
    modelName,
    contexts,
    links,
    asyncSeams,
    variationPoints,
    limitations,
  } = bundle;
  return {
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
  };
}

/** Publish one contract graph and its logical business topology. */
export function releaseFilesOf(
  bundle: EvidenceApiSnapshot,
  contract = bundle.openapi,
): DeliveryFile[] {
  return [
    openApiFile(contract),
    {
      path: 'interaction-map.json',
      content: canonicalJson(interactionProjection(bundle)),
    },
    releaseTopologyFile(bundle),
  ];
}
