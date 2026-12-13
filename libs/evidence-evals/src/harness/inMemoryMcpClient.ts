import path from 'node:path';
import { createSensorsEngine, type SensorOutcome } from '@evidence/sensors';
import {
  createInProcessMcpSession,
  type EvidenceMcpAppClient,
  type McpAppState,
} from '@evidence/mcp';
import { buildWhatIfFocusContext } from '@evidence/fulfillment';
import { createDomainGraph } from '@evidence/model-core';
import type { ModelSelection } from '@evidence/model-session';
import {
  readModelDirectory,
  selectionForModelDirectory,
} from '@evidence/model-io';
import {
  createEmptyDomainModel,
  type DomainModelDocument,
} from '@evidence/schema';

const examples = path.resolve(import.meta.dirname, '../../../../examples');
const engine = createSensorsEngine({
  now: () => new Date('2026-01-01T00:00:00Z'),
});

export interface FixtureOptions {
  example?: string;
  document?: DomainModelDocument;
  selection?: ModelSelection;
  storyReviewFocus?: McpAppState['storyReviewFocus'];
  reviewRequest?: McpAppState['reviewRequest'];
  whatIf?:
    | McpAppState['whatIf']
    | Parameters<typeof buildWhatIfFocusContext>[1];
}

export async function createInMemoryMcpClient({
  example,
  document,
  selection,
  storyReviewFocus,
  reviewRequest,
  whatIf,
}: FixtureOptions = {}): Promise<
  EvidenceMcpAppClient & {
    runSensors(
      scope?: string,
      discipline?: 'L1_FM_CORE' | 'L2_DELIVERY',
    ): Promise<SensorOutcome>;
    getSnapshot: ReturnType<typeof createInProcessMcpSession>['getSnapshot'];
  }
> {
  if (example && !/^[a-z0-9-]+$/.test(example))
    throw new Error(`Invalid example: ${example}`);
  const rootPath = path.join(examples, example ?? 'empty-model');
  const modelRoot = example ? path.join(rootPath, '.evidence/model') : rootPath;
  if (example && !document) {
    const loaded = await readModelDirectory(modelRoot);
    if (loaded.issues.length)
      throw new Error(
        `${example}: ${loaded.issues.map(({ message }) => message).join(', ')}`,
      );
    document = loaded.document;
  }
  document ??= createEmptyDomainModel();
  const session = createInProcessMcpSession({
    rootPath,
    modelRoot,
    initial: { document, baseDocument: document, revision: 0 },
    sensors: engine,
    selection: () => selection ?? { kind: 'none' },
    deliverySelection: () => selectionForModelDirectory(modelRoot),
    whatIf: (current) =>
      whatIf && 'flowId' in whatIf
        ? buildWhatIfFocusContext(createDomainGraph(current), whatIf)
        : whatIf,
  });
  const getAppState = session.client.getAppState;
  return Object.assign(session.client, {
    getAppState: async () => ({
      ...(await getAppState()),
      storyReviewFocus,
      reviewRequest,
    }),
    runSensors: (scope?: string, discipline?: 'L1_FM_CORE' | 'L2_DELIVERY') =>
      session.runSensors(scope ? [scope] : undefined, undefined, discipline),
    getSnapshot: session.getSnapshot,
  });
}
