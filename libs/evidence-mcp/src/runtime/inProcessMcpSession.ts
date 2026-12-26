import { JsonPatchSchema } from '@evidence/model-session/contracts';
import { randomUUID } from 'node:crypto';
import {
  applyModelPatches,
  createReadStorySynthesizer,
  operatorDiagnosticOf,
  prepareCommittedTransaction,
  type OperatorDiagnostic,
  type CommittedOperatorTransaction,
  type ModelSelection,
} from '@evidence/model-session';
import {
  diffDomainModels,
  sliceDocumentByContext,
  summarizeDomainModel,
  type KeyDataAuditReport,
  type SensorReport,
  DomainModelValidationError,
  strictValidateDomainModel,
} from '@evidence/model-core';
import type { DeliveryProjectionPolicy } from '@evidence/delivery-contracts';
import type { DomainModelDocument } from '@evidence/schema';
import {
  checkNativeApiSensor,
  createSensorsEngine,
  type SensorOutcome,
  type SensorsEngine,
} from '@evidence/sensors';
import {
  buildDelivery,
  projectDeliveryTopologySummary,
  queryApiNetwork,
  createReadStoryProjection,
  type DeliveryBundle,
} from '@evidence/api';
import { queryWorkspaceImplementation } from '@evidence/delivery-pipeline';
import { toMcpSensorsSummary } from '../browser.js';
import { caughtToolFailure } from '../server/toolRecovery.js';
import {
  toMcpOpenApiContract,
  toMcpStageGateResult,
} from '../server/documentAdapters.js';
import {
  EvidenceMcpError,
  type EvidenceMcpAppClient,
  type McpAppState,
  type McpDiagnosticRequest,
  type McpDiagnosticResult,
  type McpPatchInput,
  type McpPatchResult,
} from '../types.js';
import { writtenStoryIds, type ModelWriteReceipt } from '../writeOutcomes.js';

export interface McpSessionSnapshot {
  readonly document: DomainModelDocument;
  readonly revision: number;
  readonly baseDocument?: DomainModelDocument;
}

type SessionOptions = {
  maintainReads?: Parameters<typeof prepareCommittedTransaction>[3];
  getDeliveryPolicy?: () => DeliveryProjectionPolicy;
  rootPath: string;
  modelRoot: string;
  implementationSnapshot?: (
    document: DomainModelDocument,
    revision: number,
  ) => {
    document: DomainModelDocument;
    sourcePaths: ReadonlyMap<string, string>;
  };
  initial?: McpSessionSnapshot;
  selection?: () => ModelSelection;
  whatIf?: (document: DomainModelDocument) => McpAppState['whatIf'];
  storyReadiness?: (
    document: DomainModelDocument,
  ) => McpAppState['storyReadiness'];
  loadDocument?: () => Promise<DomainModelDocument>;
  /** Desktop handoffs read saved sources rather than uncommitted authoring state. */
  loadSavedDelivery?: () => Promise<DeliveryBundle>;
  stageGateUsesSavedSources?: boolean;
  sensors?: Pick<SensorsEngine, 'runFullSensors'> &
    Partial<Pick<SensorsEngine, 'checkStageGate'>>;
  publishReport?: (report: SensorReport) => void;
};

export type McpSessionCommit = {
  result: McpPatchResult;
  transaction?: CommittedOperatorTransaction;
};

function projectKeyDataAudit(report: KeyDataAuditReport | undefined) {
  return {
    producedBy: report ? 'native' : 'unavailable',
    keyDataCount: report?.keyDataCount ?? 0,
    counts: report?.counts ?? {},
    needsDecision: report?.needsDecision ?? [],
    derived: report?.derived ?? [],
    note:
      report?.note ??
      '关键数据台账暂不可用：模型目录未通过读取，或检查尚未运行。',
  };
}

/** In-memory authoring state shared by desktop tools and offline evaluations. */
export function createInProcessMcpSession(options: SessionOptions) {
  const { rootPath, modelRoot, getDeliveryPolicy } = options;
  const maintainReads =
    options.maintainReads ??
    (getDeliveryPolicy &&
      createReadStorySynthesizer(createReadStoryProjection(getDeliveryPolicy)));
  const engine = createSensorsEngine();
  const selection = () => options.selection?.() ?? ({ kind: 'none' } as const);
  let snapshot = options.initial && structuredClone(options.initial);
  let report: SensorReport | undefined;
  let runSequence = 0;
  let batching = false;
  let closed = false;
  const history: CommittedOperatorTransaction[] = [];
  // Revision numbers can be reused after a review rollback. The receipt ID
  // identifies the exact snapshot without retaining historical documents.
  const receipts = new Map<string, ModelWriteReceipt>();
  let currentReceiptId: string | undefined;
  const requireSnapshot = () => {
    if (!snapshot)
      throw new EvidenceMcpError('NO_ACTIVE_PROJECT', '当前画布尚未同步。');
    return snapshot;
  };
  const rejected = (
    error: string,
    code = 'PATCH_REJECTED',
    diagnostic?: OperatorDiagnostic,
    target?: Extract<McpPatchResult, { success: false }>['target'],
  ): McpSessionCommit => ({
    result: {
      success: false,
      error,
      code,
      ...(diagnostic && { diagnostic }),
      ...(target && { target }),
      revision: snapshot?.revision ?? 0,
      undoable: false,
      diagnostics: [{ severity: 'block', code, message: error }],
    },
  });
  function commitPatch(
    request: McpPatchInput,
    expectedRevision: number,
    source: 'agent' | 'mcp' = 'mcp',
    validateOnly = false,
    validateChanges?: (
      before: DomainModelDocument,
      after: DomainModelDocument,
    ) => { error: string; code: string } | undefined,
  ): McpSessionCommit {
    if (!snapshot || snapshot.revision !== expectedRevision)
      return rejected('画布修订版本已变化，请重试。', 'transaction.stale', {
        code: 'transaction.stale',
      });
    try {
      const prepared = prepareCommittedTransaction(
        snapshot.document,
        request,
        source,
        maintainReads,
      );
      const { transaction, document, operatorResult } = prepared;
      const rejection = validateChanges?.(snapshot.document, document);
      if (rejection) return rejected(rejection.error, rejection.code);
      if (validateOnly)
        return {
          result: {
            success: true,
            revision: snapshot.revision,
            undoable: false,
            diagnostics: [],
            appliedCommands: [],
            createdIds: [],
            createdEntities: [],
          },
        };
      const diagnostics = strictValidateDomainModel(document).issues.map(
        (issue) => ({
          severity: 'block' as const,
          code: issue.code,
          message: `${issue.path}: ${issue.message}`,
        }),
      );
      const changes: NonNullable<McpPatchResult['changes']>[number][] = [];
      let receipt: ModelWriteReceipt | undefined;
      if (transaction) {
        const diff = diffDomainModels(snapshot.document, document);
        for (const [kind, items] of [
          ['entity', [...diff.contexts, ...diff.entities]],
          ['relationship', diff.relationships],
        ] as const) {
          for (const { id, label, changeType } of items)
            if (changeType !== 'unchanged')
              changes.push({ id, label, kind, change: changeType });
        }
        snapshot = { ...snapshot, document, revision: snapshot.revision + 1 };
        history.push(transaction);
        report = undefined;
        const receiptId = randomUUID();
        currentReceiptId = receiptId;
        receipt = Object.freeze({
          receiptId,
          modelId: document.manifest.id,
          operator: request.operator,
          submittedRevision: snapshot.revision,
          targetStoryIds: Object.freeze(writtenStoryIds(request.command)),
          saveStatus: batching && source === 'agent' ? 'staged' : 'saved',
        });
        receipts.set(receiptId, receipt);
        if (receipts.size > 128) receipts.delete(receipts.keys().next().value!);
      }
      return {
        transaction: transaction ?? undefined,
        result: {
          success: true,
          revision: snapshot.revision,
          ...(receipt && { receipt }),
          undoable: !!transaction,
          diagnostics,
          appliedCommands: transaction ? [transaction.operator] : [],
          createdIds: transaction?.createdIds ?? [],
          createdEntities: transaction?.createdEntities ?? [],
          operatorResult,
          ...(changes.length && { changes }),
        },
      };
    } catch (error) {
      const { message, code, target } = caughtToolFailure(
        request.operator,
        error,
      );
      const diagnostic = operatorDiagnosticOf(error);
      const redact =
        source === 'mcp' && error instanceof DomainModelValidationError;
      return rejected(
        redact ? 'OPERATION_FAILED' : message,
        diagnostic?.code ?? code,
        diagnostic,
        target,
      );
    }
  }
  function getBaselineDiff({ document, baseDocument }: McpSessionSnapshot) {
    if (!baseDocument) return null;
    const diff = diffDomainModels(baseDocument, document);
    const changed = <T extends { changeType: string }>(items: readonly T[]) =>
      items.filter(({ changeType }) => changeType !== 'unchanged');
    return {
      ...diff,
      contexts: changed(diff.contexts),
      entities: changed(diff.entities),
      relationships: changed(diff.relationships),
      rules: changed(diff.rules),
      stories: changed(diff.stories),
      keyData: changed(diff.keyData),
    };
  }
  async function runSensors(
    scopeRefs?: readonly string[],
    signal?: AbortSignal,
  ): Promise<SensorOutcome> {
    const sequence = ++runSequence;
    const captured = snapshot;
    const outcome = await (options.sensors ?? engine).runFullSensors({
      modelRoot,
      document: captured?.document,
      baseDocument: captured?.baseDocument,
      scopeRefs,
      signal,
    });
    const checked = captured
      ? {
          ...outcome.report,
          documentRevision:
            outcome.report.documentRevision ?? captured.revision,
        }
      : outcome.report;
    if (
      !closed &&
      !signal?.aborted &&
      sequence === runSequence &&
      snapshot === captured &&
      (!captured || checked.documentRevision === captured.revision)
    ) {
      report = checked;
      if (!batching) options.publishReport?.(checked);
    }
    return { ...outcome, report: checked };
  }
  const project = async () =>
    options.loadSavedDelivery
      ? options.loadSavedDelivery()
      : buildDelivery(requireSnapshot().document, getDeliveryPolicy?.());
  const client = {
    async getAppState(view?: {
      selection: ModelSelection;
      whatIf?: McpAppState['whatIf'];
      storyReviewFocus?: McpAppState['storyReviewFocus'];
      reviewRequest?: McpAppState['reviewRequest'];
    }) {
      return {
        isRunning: !closed,
        activeProject: snapshot
          ? {
              rootPath,
              modelRoot,
              modelId: snapshot.document.manifest.id,
              documentRevision: snapshot.revision,
            }
          : null,
        selection: view?.selection ?? selection(),
        ...(snapshot &&
          options.storyReadiness && {
            storyReadiness: options.storyReadiness(snapshot.document),
          }),
        storyReviewFocus: view?.storyReviewFocus,
        reviewRequest: view?.reviewRequest,
        whatIf: view
          ? view.whatIf
          : snapshot && options.whatIf?.(snapshot.document),
        sensorsSummary: toMcpSensorsSummary(report),
        mcp: { connections: 1, calls: 0 },
      };
    },
    async getDomainModel(input) {
      const document = sliceDocumentByContext(
        requireSnapshot().document,
        input,
      );
      return {
        document: structuredClone(document),
        summary: summarizeDomainModel(document),
      };
    },
    async getModelHistory({
      includeBaselineDiff,
      limit = 20,
    }): ReturnType<EvidenceMcpAppClient['getModelHistory']> {
      const current = requireSnapshot();
      return structuredClone({
        revision: current.revision,
        total: history.length,
        transactions: history
          .slice(-limit)
          .reverse()
          .map(({ operator, rationale, affectedIds, createdIds }) => ({
            operator,
            rationale,
            affectedIds,
            createdIds,
          })),
        ...(includeBaselineDiff && { baselineDiff: getBaselineDiff(current) }),
      });
    },
    async commitOperator(request) {
      return commitPatch(request, snapshot?.revision ?? 0).result;
    },
    async readModelDiagnostics(
      request: McpDiagnosticRequest,
      signal?: AbortSignal,
    ): Promise<McpDiagnosticResult> {
      signal?.throwIfAborted();
      if (request.method === 'preflight_model_operator')
        return {
          value: commitPatch(
            request.request,
            requireSnapshot().revision,
            'mcp',
            true,
          ).result,
        };
      if (request.method === 'get_implementation_context') {
        const { document, revision } = requireSnapshot();
        const resolved = options.implementationSnapshot?.(document, revision);
        const value = await queryWorkspaceImplementation(
          rootPath,
          resolved?.document ?? document,
          {
            target: request.target,
            audience: request.audience,
          },
          resolved?.sourcePaths,
        );
        signal?.throwIfAborted();
        return { value };
      }
      if (request.method === 'run_sensors' && request.receiptId !== undefined) {
        const { receiptId } = request;
        const receipt = receipts.get(receiptId);
        if (!receipt)
          return { value: null, receiptUnavailable: 'receipt-not-found' };
        if (receiptId !== currentReceiptId)
          return {
            value: null,
            receipt,
            receiptUnavailable: 'receipt-superseded',
          };
        const captured = snapshot;
        try {
          const { report: checked } = await runSensors(undefined, signal);
          signal?.throwIfAborted();
          return {
            value: checked,
            receipt,
            ...(captured !== snapshot && {
              receiptUnavailable: 'receipt-superseded',
            }),
          };
        } catch {
          signal?.throwIfAborted();
          return {
            value: null,
            receipt,
            receiptUnavailable:
              captured === snapshot ? 'check-error' : 'receipt-superseded',
          };
        }
      }
      if (request.method === 'run_sensors') {
        const outcome = await runSensors(
          request.scope ? [request.scope] : undefined,
          signal,
        );
        signal?.throwIfAborted();
        return {
          value: request.includeKeyDataDetails
            ? {
                ...outcome.report,
                keyDataAudit: projectKeyDataAudit(outcome.keyData),
              }
            : outcome.report,
        };
      }
      if (request.refreshSensors) await runSensors(undefined, signal);
      signal?.throwIfAborted();
      const captured = snapshot;
      const current =
        captured?.document ??
        (options.loadDocument
          ? await options.loadDocument()
          : requireSnapshot().document);
      const patches =
        request.proposedPatches !== undefined
          ? JsonPatchSchema.parse(request.proposedPatches)
          : undefined;
      const { summary, diff, issues } = await checkNativeApiSensor({
        currentDocument: patches
          ? applyModelPatches(current, patches)
          : current,
        baseDocument: patches ? current : captured?.baseDocument,
        policy: getDeliveryPolicy?.(),
      });
      return { value: { summary, diff, issues } };
    },
    async runStageGate({ target }) {
      const document = options.stageGateUsesSavedSources
        ? undefined
        : snapshot?.document;
      try {
        return toMcpStageGateResult(
          await (options.sensors?.checkStageGate ?? engine.checkStageGate)({
            modelRoot,
            target,
            document,
            // On desktop the saved manifest, not a pending edit, owns the scope.
            scopeRefs: options.stageGateUsesSavedSources
              ? 'manifest'
              : document?.manifest.entryContextRefs,
          }),
        );
      } catch (error) {
        return {
          passed: false,
          exitCode: 1,
          blockingReasons: [
            error instanceof Error
              ? error.message
              : '阶段门禁无法执行；请确认模型目录可读。',
          ],
        };
      }
    },
    async getScreenshot() {
      throw new EvidenceMcpError(
        'SCREENSHOT_FAILED',
        '当前会话没有画布渲染器。',
      );
    },
    async getApiTopology() {
      return projectDeliveryTopologySummary(await project());
    },
    async getApiNetworkNextHops(input) {
      return queryApiNetwork((await project()).network, input);
    },
    async previewOpenApiContract() {
      return toMcpOpenApiContract(await project());
    },
  } satisfies EvidenceMcpAppClient;

  return {
    client,
    commitPatch,
    rejected,
    runSensors,
    snapshot: () => snapshot,
    beginBatch() {
      if (batching) throw new Error('已有正在写入的审阅轮次。');
      const previous = requireSnapshot();
      const previousReceiptId = currentReceiptId;
      const previousReport = report;
      const previousLength = history.length;
      batching = true;
      return (accepted: boolean) => {
        batching = false;
        if (!accepted && !closed) {
          snapshot = previous;
          currentReceiptId = previousReceiptId;
          history.length = previousLength;
          report = previousReport;
          runSequence++;
        }
      };
    },
    latestReport: () => report ?? null,
    getSnapshot: () => structuredClone({ ...requireSnapshot(), history }),
    replace(next: McpSessionSnapshot) {
      if (closed || (snapshot && next.revision <= snapshot.revision)) return;
      snapshot = structuredClone({
        ...next,
        baseDocument: snapshot?.baseDocument ?? next.baseDocument,
      });
      currentReceiptId = undefined;
      history.length = 0;
      report = undefined;
    },
    dispose() {
      closed = true;
      snapshot = undefined;
      report = undefined;
      history.length = 0;
      receipts.clear();
    },
  };
}
