import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import {
  deploymentFilesOf,
  type DeploymentOverlay,
} from './deploymentOverlay.js';
import type { EvidenceApiSnapshot as DeliveryBundle } from '../types.js';
import { prettyCanonicalJson as canonicalJson } from '@evidence-poc/evidence-schema';
import { contextContractsOf } from '../projection/modelDelivery.js';

/** One file a delivery hand-off writes, relative to the chosen directory. */
export interface DeliveryFile {
  path: string;
  content: string;
}

export interface DeploymentInput {
  model: DomainModelDocument;
  overlay: DeploymentOverlay;
}

/** Serialize the aggregate and its context and optional deployment views together. */
export const releaseFilesOf = (
  bundle: DeliveryBundle,
  deployment?: DeploymentInput,
): DeliveryFile[] => {
  const json = canonicalJson;
  const files: DeliveryFile[] = [
    { path: 'openapi.json', content: json(bundle.openapi) },
    {
      path: 'topology.json',
      content: json({
        schemaVersion: bundle.schemaVersion,
        modelId: bundle.modelId,
        modelName: bundle.modelName,
        modelVersion: bundle.modelVersion,
        contexts: bundle.contexts,
        links: bundle.links,
        limitations: bundle.limitations,
      }),
    },
    { path: 'projection.json', content: json(bundle) },
  ];

  for (const { contextId, contract } of contextContractsOf(bundle)) {
    const directory = `contexts/${contextId}`;
    const context = bundle.contexts.find(({ id }) => id === contextId);
    if (context === undefined) throw new Error(`Unknown context: ${contextId}`);
    files.push({ path: `${directory}/openapi.json`, content: json(contract) });
    files.push({
      path: `${directory}/README.md`,
      content: [
        `# ${context.name.replace(/[\r\n]+/g, ' ')}`,
        '',
        `- 上下文：\`${context.id}\``,
        `- 能力类型：\`${context.kind}\``,
        `- 操作数：${context.routes.length}`,
        '',
        context.notes,
        '',
        '此契约与聚合视图共享 URI，不指定部署方式。',
        '',
      ].join('\n'),
    });
  }

  if (deployment)
    files.push(
      ...deploymentFilesOf(bundle, deployment.model, deployment.overlay),
    );
  return files;
};

export const deliveryFilesOf = (
  bundle: DeliveryBundle,
  deployment?: DeploymentInput,
): DeliveryFile[] => {
  const files = releaseFilesOf(bundle, deployment);
  files.push(
    { path: 'routes.json', content: canonicalJson(bundle.routes) },
    {
      path: 'http-journeys.json',
      content: canonicalJson({
        runtimeValidated: false,
        journeys: bundle.journeys,
        hypermediaFormat: bundle.hypermediaFormat,
        hypermedia: bundle.hypermedia,
        affordances: bundle.affordances,
      }),
    },
  );
  if (bundle.limitations.length > 0) {
    files.push({
      path: 'limitations.md',
      content: [
        `# ${bundle.modelName} · 尚未闭环的能力`,
        '',
        '以下内容模型尚未给出答案，交付物按缺口保留，不做推测：',
        '',
        ...bundle.limitations.map((limitation) => `- ${limitation}`),
        '',
      ].join('\n'),
    });
  }

  return files;
};
