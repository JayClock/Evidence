import { buildDelivery } from '@evidence/api';
import { projectAcceptanceTests } from '@evidence/acceptance-compiler';
import type { ChainStartInput } from '@evidence/desktop-contracts/chainDebug';
import {
  readDeliverySelection,
  readWorkspaceConfig,
  resolveWorkspaceConfig,
} from '@evidence/model-io';

export async function startChainDebug(
  input: ChainStartInput,
  signal: AbortSignal,
) {
  const { document, rootPath, flowId, target } = input;
  const { delivery, acceptance } = resolveWorkspaceConfig(
    readWorkspaceConfig(rootPath),
  );
  const snapshot = buildDelivery(
    document,
    readDeliverySelection(rootPath),
    delivery,
  );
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
