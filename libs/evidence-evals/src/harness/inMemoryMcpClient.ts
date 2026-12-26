import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { createSensorsEngine, type SensorOutcome } from '@evidence/sensors';
import {
  createInProcessMcpSession,
  type EvidenceMcpAppClient,
  type McpAppState,
} from '@evidence/mcp';
import { buildWhatIfFocusContext } from '@evidence/fulfillment';
import {
  createDomainGraph,
  DomainModelDocumentSchema,
} from '@evidence/model-core';
import { configForModelDirectory, workspacePaths } from '@evidence/model-io';
import type { ModelSelection } from '@evidence/model-session';
import {
  createEmptyDomainModel,
  type DomainModelDocument,
} from '@evidence/schema';

const fixtures = path.resolve(import.meta.dirname, '../../tests/fixtures');
const fixtureFiles = {
  agreement: 'agreement.json',
  subscription: 'subscription.json',
  renewal: 'renewal.json',
  settlement: 'settlement.json',
  catalog: 'catalog.json',
  renovation: 'renovation.json',
} as const;
const engine = createSensorsEngine({
  now: () => new Date('2026-01-01T00:00:00Z'),
});

export interface FixtureOptions {
  fixture?: keyof typeof fixtureFiles;
  document?: DomainModelDocument;
  /** Read delivery configuration from an existing workspace. */
  workspaceRoot?: string;
  /** Additional review state for a staged case. */
  assumptions?: DomainModelDocument['assumptions'];
  selection?: ModelSelection;
  storyReviewFocus?: McpAppState['storyReviewFocus'];
  reviewRequest?: McpAppState['reviewRequest'];
  whatIf?:
    | McpAppState['whatIf']
    | Parameters<typeof buildWhatIfFocusContext>[1];
}

export async function createInMemoryMcpClient({
  fixture,
  document,
  workspaceRoot,
  assumptions,
  selection,
  storyReviewFocus,
  reviewRequest,
  whatIf,
}: FixtureOptions = {}): Promise<
  EvidenceMcpAppClient & {
    runSensors(scope?: string): Promise<SensorOutcome>;
    getSnapshot: ReturnType<typeof createInProcessMcpSession>['getSnapshot'];
    exposesTopLevelCollections(): boolean;
  }
> {
  let source: unknown;
  let filename: string | undefined;
  if (fixture !== undefined) {
    if (typeof fixture !== 'string' || !Object.hasOwn(fixtureFiles, fixture))
      throw new Error(`Unknown eval fixture: ${fixture}`);
    if (document !== undefined)
      throw new Error('Supply either an eval fixture or a document');
    filename = path.join(fixtures, fixtureFiles[fixture]);
    try {
      source = JSON.parse(await readFile(filename, 'utf8'));
    } catch (error) {
      throw new Error(`Invalid eval fixture ${filename}: ${String(error)}`, {
        cause: error,
      });
    }
  } else {
    source = document === undefined ? createEmptyDomainModel() : document;
  }
  const parsed = DomainModelDocumentSchema.safeParse(source);
  if (!parsed.success) {
    if (!filename) throw parsed.error;
    throw new Error(
      `Invalid eval fixture ${filename}: ${parsed.error.message}`,
      {
        cause: parsed.error,
      },
    );
  }
  const initial = parsed.data;
  if (
    filename &&
    (!initial.entities.length || !initial.manifest.entryContextRefs.length)
  )
    throw new Error(
      `Invalid eval fixture ${filename}: expected entities and an entry context`,
    );
  const { root: rootPath, model: modelRoot } = workspacePaths(
    workspaceRoot ?? path.join(fixtures, fixture ?? 'empty-model'),
  );
  const current = assumptions
    ? DomainModelDocumentSchema.parse({
        ...initial,
        assumptions: [...(initial.assumptions ?? []), ...assumptions],
      })
    : initial;
  const getDeliveryPolicy = () => configForModelDirectory(modelRoot).delivery;
  const session = createInProcessMcpSession({
    getDeliveryPolicy,
    rootPath,
    modelRoot,
    initial: { document: current, baseDocument: current, revision: 0 },
    sensors: engine,
    selection: () => selection ?? { kind: 'none' },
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
    runSensors: (scope?: string) =>
      session.runSensors(scope ? [scope] : undefined),
    getSnapshot: session.getSnapshot,
    exposesTopLevelCollections: () =>
      getDeliveryPolicy().hypermedia.exposeTopLevelCollections,
  });
}
