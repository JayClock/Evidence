import { buildDelivery } from '@evidence/api';
import { projectAcceptanceTests } from '@evidence/acceptance-compiler';
import type { ChainTarget } from '@evidence/acceptance/chainSession';
import type { DomainModelDocument } from '@evidence/schema';
import {
  readWorkspaceConfig,
  resolveWorkspaceConfig,
} from '@evidence/model-io';

interface ChainStartInput {
  id: string;
  rootPath: string;
  flowId: string;
  document: DomainModelDocument;
  target: ChainTarget;
}
export async function startChainDebug(
  input: ChainStartInput,
  signal: AbortSignal,
) {
  const { document, rootPath, flowId, target } = input;
  const { delivery, acceptance } = resolveWorkspaceConfig(
    readWorkspaceConfig(rootPath),
  );
  const snapshot = buildDelivery(document, delivery);
  const { routes, openapi } = snapshot;
  const projection = projectAcceptanceTests(
    document,
    routes,
    undefined,
    openapi,
    {
      delivery: snapshot,
      execution: { auth: delivery.auth, acceptance },
    },
  );
  const { startChainSession } = await import(
    '@evidence/acceptance/chainSession'
  );
  return startChainSession(
    projection,
    {
      ...snapshot,
      model: document,
      document: openapi,
      contextIds: [...new Set(routes.map(({ contextRef }) => contextRef))],
    },
    flowId,
    target,
    signal,
  );
}
