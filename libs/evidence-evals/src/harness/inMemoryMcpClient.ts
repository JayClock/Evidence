import path from 'node:path';
import { buildWhatIfFocusContext } from '@evidence-poc/evidence-agent';
import {
  createSensorsEngine,
  checkNativeApiSensor,
  type SensorReport,
} from '@evidence-poc/evidence-agent-sensors';
import { toMcpSensorsSummary } from '@evidence-poc/evidence-mcp/browser';
import { queryApiNetwork, buildDelivery } from '@evidence-poc/evidence-api';
import {
  EvidenceMcpError,
  toMcpContextTopology,
  toMcpOpenApiContract,
  toMcpKeyDataAudit,
  toMcpStageGateResult,
  type EvidenceMcpAppClient,
  type McpAppState,
} from '@evidence-poc/evidence-mcp';
import {
  applyModelPatches,
  createDomainGraph,
  prepareCommittedTransaction,
  selectedEntityDetails,
  sliceDocumentByContext,
  summarizeDomainModel,
  type CommittedOperatorTransaction,
  type ModelSelection,
} from '@evidence-poc/evidence-model-core';
import {
  readModelDirectory,
  selectionForModelDirectory,
} from '@evidence-poc/evidence-model-io';
import {
  createEmptyDomainModel,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';

const examples = path.resolve(import.meta.dirname, '../../../../examples');
const engine = createSensorsEngine({
  now: () => new Date('2026-01-01T00:00:00Z'),
});

export interface FixtureOptions {
  example?: string;
  document?: DomainModelDocument;
  selection?: ModelSelection;
  whatIf?:
    | McpAppState['whatIf']
    | Parameters<typeof buildWhatIfFocusContext>[1];
}

export async function createInMemoryMcpClient({
  example,
  document: initial,
  selection = { kind: 'none' },
  whatIf,
}: FixtureOptions = {}) {
  if (example && !/^[a-z0-9-]+$/.test(example))
    throw new Error(`Invalid example: ${example}`);
  const modelRoot = example
    ? path.join(examples, example, '.evidence/model')
    : path.join(examples, 'empty-model');
  if (example && !initial) {
    const { document, issues } = await readModelDirectory(modelRoot);
    if (issues.length)
      throw new Error(
        `${example}: ${issues.map((issue) => issue.message).join(', ')}`,
      );
    initial = document;
  }
  const baseline = structuredClone(initial ?? createEmptyDomainModel());
  let document = baseline;
  const history: CommittedOperatorTransaction[] = [];
  let report: SensorReport | undefined;
  const deliverySelection = selectionForModelDirectory(modelRoot);
  const project = () => buildDelivery(document, undefined, deliverySelection);
  const runSensors = (scope?: string) =>
    engine.runFullSensors({
      document,
      modelRoot,
      scopeRefs: scope ? [scope] : undefined,
    });
  const client: EvidenceMcpAppClient = {
    async getAppState() {
      return {
        isRunning: true,
        activeProject: {
          rootPath: path.dirname(path.dirname(modelRoot)),
          modelRoot,
          modelId: document.manifest.id,
          modelVersion: document.manifest.version,
          documentRevision: history.length,
        },
        selection,
        whatIf:
          whatIf && 'flowId' in whatIf
            ? buildWhatIfFocusContext(createDomainGraph(document), whatIf)
            : whatIf,
        sensorsSummary: toMcpSensorsSummary(report),
        mcp: { connections: 1, calls: 0 },
      };
    },
    async getDomainModel(options) {
      const projected = sliceDocumentByContext(document, options);
      return {
        document: structuredClone(projected),
        summary: summarizeDomainModel(projected),
      };
    },
    async getSelectedEntity() {
      const result = selectedEntityDetails(
        createDomainGraph(document),
        selection,
      );
      if (!result)
        throw new EvidenceMcpError(
          'NO_SELECTION',
          '画布上没有选中的业务对象。',
        );
      return structuredClone(result);
    },
    async applyModelPatch(request) {
      try {
        const next = prepareCommittedTransaction(document, request, 'mcp');
        if (next.transaction) {
          history.push(next.transaction);
          document = next.document;
          report = undefined;
        }
        return {
          success: true,
          revision: history.length,
          undoable: !!next.transaction,
          diagnostics: [],
          appliedCommands: next.transaction ? [request.operator] : [],
          createdIds: next.transaction?.createdIds ?? [],
          createdEntities: next.transaction?.createdEntities ?? [],
          operatorResult: next.operatorResult,
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          success: false,
          error: message,
          revision: history.length,
          undoable: false,
          diagnostics: [{ severity: 'block', code: 'PATCH_REJECTED', message }],
        };
      }
    },
    async readModelDiagnostics(request) {
      if (request.method === 'run_sensors') {
        const checked = document;
        const result = await runSensors(request.scope);
        if (checked === document) report = result.report;
        return { value: result.report };
      }
      const currentDocument =
        request.method === 'get_api_diff' && request.proposedPatches
          ? applyModelPatches(document, request.proposedPatches)
          : document;
      const api = await checkNativeApiSensor({
        currentDocument,
        baseDocument: baseline,
        selection: deliverySelection,
      });
      return {
        value: { summary: api.summary, diff: api.diff, issues: api.issues },
      };
    },
    async runStageGate({ target }) {
      const gate = await engine.checkStageGate({
        document,
        modelRoot,
        target,
        scopeRefs: document.manifest.entryContextRefs,
      });
      return toMcpStageGateResult(gate);
    },
    async getKeyDataAudit() {
      return toMcpKeyDataAudit((await runSensors()).keyData);
    },
    async getScreenshot() {
      throw new EvidenceMcpError(
        'SCREENSHOT_FAILED',
        '离线评测没有画布渲染器。',
      );
    },
    async readContextTopology() {
      return toMcpContextTopology(project());
    },
    async getApiNetworkNextHops(input) {
      return queryApiNetwork(project().network, input);
    },
    async exportOpenApiContract() {
      return toMcpOpenApiContract(project());
    },
  };
  return Object.assign(client, {
    runSensors,
    getSnapshot: () =>
      structuredClone({ document, revision: history.length, history }),
  });
}
