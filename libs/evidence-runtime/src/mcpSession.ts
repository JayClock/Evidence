import { createReadStorySynthesizer } from '@evidence/agent/browser';
import { synthesizeReadStories } from '@evidence/api/delivery';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import type {
  AgentTurnFocus,
  CanvasContext,
  McpWriteSettlement,
  PatchTransaction,
  RehearsalScope,
} from '@evidence/protocol/agent';
import type { LiveDeliveryInput } from '@evidence/protocol/agent';
import type { SensorsEngine } from '@evidence/sensors';
import {
  buildWhatIfFocusContext,
  type WhatIfFocusContext,
} from '@evidence/fulfillment';
import {
  createDomainGraph,
  projectModelStories,
  rehearsalRangeOf,
  type DomainGraph,
  type SensorReport,
} from '@evidence/model-core';
import {
  describeSelectionContext,
  matchesCanvasFocus,
  primaryNodeIdOf,
  findEntityByRef,
  MODEL_OPERATORS,
  type ModelSelection,
  type StoryReviewFocus,
} from '@evidence/model-session';
import {
  createInProcessMcpSession,
  type EvidenceMcpAppRequest,
  type EvidenceMcpAppResult,
  type McpBridgeContext,
  type McpPatchInput,
  type McpPatchResult,
} from '@evidence/mcp';
import {
  openWorkspace,
  readModelDirectory,
  readWorkspaceConfig,
  resolveWorkspaceConfig,
  workspacePaths,
} from '@evidence/model-io';
import {
  canonicalStepRef,
  equalJsonData,
  type StoryReviewRequest,
} from '@evidence/schema';
import { parseLiveDeliveryInput } from './liveInput.js';
import { readDelivery } from './readDelivery.js';
import { storyReadinessFor } from './storyService.js';

export const isMcpModelWrite = (name: string) =>
  Object.hasOwn(MODEL_OPERATORS, name);

function canvasContextFor(
  projectRoot: string,
  graph: DomainGraph,
  selection: ModelSelection,
): CanvasContext {
  const context = describeSelectionContext(graph, selection);
  const edge = 'relationship' in context ? context.relationship : undefined;
  return {
    projectRoot,
    modelId: graph.document.manifest.id,
    selection,
    selectedEntities:
      context.kind === 'entity' || context.kind === 'entities'
        ? context.entities.map(({ id, ...entity }) => ({
            nodeId: id,
            ...entity,
          }))
        : [],
    ...(edge && {
      selectedRelationship: {
        edgeId: edge.id,
        kind: edge.kind,
        label: edge.label,
        sourceRef: edge.sourceRef,
        targetRef: edge.targetRef,
      },
    }),
  };
}

function turnSelection(
  focus: AgentTurnFocus,
  published: ModelSelection,
): ModelSelection {
  if (focus.kind === 'what_if')
    return {
      kind: 'entities',
      nodeIds: [focus.entityId],
      primaryId: focus.entityId,
      attributeName: null,
    };
  if (matchesCanvasFocus(focus, published)) return published;
  if (focus.kind === 'canvas') return { kind: 'none' };
  if (focus.kind === 'relationship')
    return { kind: 'relationship', edgeId: focus.edgeId };
  return {
    kind: 'entities',
    nodeIds: [...new Set(focus.nodeIds)],
    primaryId: focus.nodeIds[0],
    attributeName: null,
  };
}

function rehearsalStepsOf(
  rootPath: string,
  graph: DomainGraph,
  scope: RehearsalScope,
) {
  const { flowId, fromStep, toStep } = scope;
  const { selected } = projectModelStories(graph.document, {
    targetFlowId: flowId,
    readiness: storyReadinessFor(rootPath, graph.document),
  });
  const range = rehearsalRangeOf(selected?.projection.prefixProgress);
  if (
    !selected ||
    !range ||
    fromStep < range.fromStep ||
    toStep > range.toStep ||
    toStep < fromStep
  )
    throw new Error('演练范围已变化，请重新选择。');
  const sequences = new Set(
    selected.projection.gapSlots
      .filter(
        (slot) =>
          slot.category === 'example' &&
          slot.stepSequence >= fromStep &&
          slot.stepSequence <= toStep,
      )
      .map(({ stepSequence }) => stepSequence),
  );
  if (!sequences.size) throw new Error('所选范围已没有演练缺口。');
  return new Set(
    selected.flow.steps
      .filter(({ sequence }) => sequences.has(sequence))
      .map(({ storyId, stepId }) => canonicalStepRef(storyId, stepId)),
  );
}

type ActiveTurn = {
  id: string;
  canvas: CanvasContext;
  focusNodeId: string | null;
  readOnly: boolean;
  rehearsalSteps?: ReadonlySet<string>;
  whatIf?: WhatIfFocusContext;
  storyReviewFocus?: StoryReviewFocus;
  reviewRequest?: StoryReviewRequest;
  reviewWriteApplied?: boolean;
  controller: AbortController;
  sessionToken?: string;
  running: boolean;
};

export function createRuntimeMcpSession({
  rootPath,
  sensors,
  publishReport,
  getTurn,
  approve,
  onCommit,
}: {
  rootPath: string;
  sensors?: Pick<SensorsEngine, 'runFullSensors'>;
  publishReport: (report: SensorReport) => void;
  getTurn: () => ActiveTurn | null;
  approve?: (request: {
    taskId: string;
    revision: number;
    patch: McpPatchInput;
    signal: AbortSignal;
  }) => Promise<boolean>;
  onCommit: (transaction: PatchTransaction) => void;
}) {
  const workspace = workspacePaths(rootPath);
  const session = createInProcessMcpSession({
    maintainReads: createReadStorySynthesizer((model) =>
      synthesizeReadStories(
        model,
        resolveWorkspaceConfig(readWorkspaceConfig(rootPath)).delivery
          .hypermedia,
      ),
    ),
    rootPath,
    modelRoot: workspace.model,
    sensors,
    publishReport,
    storyReadiness: (document) => storyReadinessFor(rootPath, document),
    loadSavedDelivery: () => readDelivery(openWorkspace(rootPath).model),
    stageGateUsesSavedSources: true,
    loadDocument: async () =>
      (await readModelDirectory(openWorkspace(rootPath).model)).document,
  });
  let publishedSelection: ModelSelection = { kind: 'none' };

  const commit = (
    request: McpPatchInput,
    expectedRevision: number,
    { sessionToken }: McpBridgeContext = {},
  ) => {
    const turn = getTurn();
    const reject = (error: string) => ({
      result: session.rejected(error).result,
      transaction: undefined,
    });
    if (
      sessionToken !== undefined &&
      (!turn?.running ||
        sessionToken !== turn.sessionToken ||
        turn.controller.signal.aborted)
    )
      return reject('ACP 访谈已结束或取消，未提交模型变更。');
    if (turn && sessionToken === undefined)
      return reject('AI 正在编辑模型，请等待本轮结束。');
    if (turn?.readOnly) return reject('本轮探问只读，未提交模型变更。');
    try {
      const command = request.command;
      if (
        command.operator === 'review_dispute' ||
        command.operator === 'rename_ubiquitous_term'
      )
        return reject('该操作由工作台执行。');
      if (
        turn?.reviewWriteApplied &&
        ['resolve_assumptions', 'spawn_variation_story'].includes(
          command.operator,
        )
      )
        return reject('本轮已记录所选业务动作。');
      if (command.operator === 'resolve_assumptions') {
        const decision = turn?.reviewRequest;
        if (
          decision?.kind !== 'assumption' ||
          !['select_alternative', 'override'].includes(
            decision.resolution.action,
          ) ||
          !equalJsonData(command.input.resolutions, [decision.resolution])
        )
          return reject('请先在审核台选择需要改写的业务口径。');
      }
      if (command.operator === 'spawn_variation_story') {
        const decision = turn?.reviewRequest;
        if (
          decision?.kind !== 'variation' ||
          command.input.sourceStoryId !== decision.storyId ||
          command.input.variationKind !== decision.variationKind
        )
          return reject('请先在审核台选择第二例子的变化点。');
      }
      if (
        turn?.reviewRequest?.kind === 'dispute' &&
        turn.reviewRequest.targetStepRef &&
        command.operator !== 'upsert_dispute_playbacks'
      )
        return reject('字段质询只记录举证链和凭证缺口。');
      if (
        command.operator === 'upsert_dispute_playbacks' &&
        turn?.reviewRequest?.kind === 'dispute'
      ) {
        const { disputeId, targetStepRef, fieldName } = turn.reviewRequest;
        const [item] = command.input.disputes;
        if (
          turn.reviewWriteApplied ||
          command.input.disputes.length !== 1 ||
          !item
        )
          return reject('本轮只核对所选争议。');
        if (disputeId) {
          if (item.id !== disputeId) return reject('本轮只核对所选争议。');
        } else if (targetStepRef && fieldName) {
          const before = session.snapshot()?.document;
          if (
            before?.disputes?.some(({ id }) => id === item.id) ||
            !item.evidenceChain.some(
              ({ stepRef, proofField }) =>
                stepRef.storyId === targetStepRef.storyId &&
                stepRef.stepId === targetStepRef.stepId &&
                proofField === fieldName,
            )
          )
            return reject('新争议须使用独立 ID，并引用所选步骤和字段。');
          request = {
            ...request,
            command: {
              operator: 'upsert_dispute_playbacks',
              input: {
                disputes: [
                  { ...item, fieldTarget: { targetStepRef, fieldName } },
                ],
              },
            },
          };
        }
      }
      if (turn?.rehearsalSteps) {
        if (command.operator !== 'upsert_stories')
          return reject('拟样轮次只能修改已有步骤的演练数据。');
        const { stories, journeys, assumptions, disputePlaybacks } =
          command.input;
        const document = session.snapshot()?.document;
        if (
          !stories?.length ||
          journeys?.length ||
          assumptions?.length ||
          disputePlaybacks?.length
        )
          return reject('拟样轮次只能修改已有步骤的演练数据。');
        for (const item of stories) {
          if (
            item.kind !== 'fulfillment' ||
            item.story ||
            item.forkFrom ||
            !item.storyId ||
            !item.steps?.upsert?.length ||
            item.steps.remove?.length ||
            item.steps.order
          )
            return reject('拟样轮次只能修改已有步骤的演练数据。');
          const { storyId } = item;
          const original = document?.stories.find(({ id }) => id === storyId);
          for (const patch of item.steps.upsert) {
            if (
              !original?.steps.some(({ id }) => id === patch.id) ||
              !turn.rehearsalSteps.has(canonicalStepRef(storyId, patch.id))
            )
              return reject('步骤不在本轮选定的演练缺口范围内。');
            if (
              Object.keys(patch).some(
                (field) =>
                  !['id', 'asOf', 'values', 'narration'].includes(field),
              )
            )
              return reject('拟样轮次只能修改 asOf、values 或必要旁白。');
          }
        }
      }
      const whatIf = turn?.whatIf;
      if (
        command.operator === 'grow_fulfillment' &&
        command.input.breachOutcomes?.length &&
        whatIf &&
        whatIf.source !== 'structural'
      ) {
        const document = session.snapshot()?.document;
        const breachOutcomes = command.input.breachOutcomes.map((breach) => {
          const ref =
            document && findEntityByRef(document, breach.requestRef)?.id;
          if ((ref ?? breach.requestRef) !== whatIf.request.id) return breach;
          const { forkSource } = breach;
          if (
            forkSource &&
            (forkSource.storyId !== whatIf.forkSource.storyId ||
              forkSource.stepId !== whatIf.forkSource.stepId)
          )
            throw new Error('违约分支的起点与当前推演步骤不一致。');
          const triggerAsOf = whatIf.forkSource.asOf;
          const asOf = forkSource?.asOf ?? triggerAsOf;
          if (asOf && triggerAsOf && Date.parse(asOf) < Date.parse(triggerAsOf))
            throw new Error(
              '违约分支首步的业务时点不能早于当前推演的触发时点。',
            );
          return {
            ...breach,
            forkSource: {
              ...forkSource,
              ...whatIf.forkSource,
              ...(asOf !== undefined && { asOf }),
            },
          };
        });
        request = {
          ...request,
          command: { ...command, input: { ...command.input, breachOutcomes } },
        };
      }
      const { result, transaction } = session.commitPatch(
        request,
        expectedRevision,
        turn ? 'agent' : 'mcp',
      );
      if (!transaction) return { result, transaction: undefined };
      if (
        turn &&
        ['resolve_assumptions', 'spawn_variation_story'].includes(
          command.operator,
        )
      )
        turn.reviewWriteApplied = true;
      if (
        turn?.reviewRequest?.kind === 'variation' &&
        command.operator === 'upsert_stories' &&
        command.input.journeys?.length
      ) {
        const decision = turn.reviewRequest;
        const document = session.snapshot()?.document;
        const comparison = document?.journeys.find(
          ({ id }) => id === decision.comparisonFlowId,
        );
        const comparedStories =
          comparison && document
            ? projectModelStories(document, {
                targetFlowId: comparison.id,
              }).flows[0]?.steps.map(({ storyId }) => storyId)
            : [decision.comparisonFlowId];
        if (
          decision.comparisonFlowId &&
          command.input.journeys.some((journey) => {
            if (journey.rootStoryId !== decision.storyId) return false;
            const providers =
              decision.variationKind === 'pre_contract'
                ? [
                    ...(journey.prerequisites ?? []),
                    ...(journey.prerequisiteBindings ?? []).map(
                      ({ providerStoryId }) => providerStoryId,
                    ),
                  ]
                : (journey.roleBindings ?? []).map(
                    ({ providerStoryId }) => providerStoryId,
                  );
            return providers.some(
              (id) =>
                id && id !== decision.storyId && comparedStories?.includes(id),
            );
          })
        )
          turn.reviewWriteApplied = true;
      }
      if (
        turn?.reviewRequest?.kind === 'dispute' &&
        command.operator === 'upsert_dispute_playbacks'
      )
        turn.reviewWriteApplied = true;
      const committed: PatchTransaction = {
        ...transaction,
        id: randomUUID(),
        turnId: turn?.id ?? randomUUID(),
        baseRevision: expectedRevision,
        revision: result.revision,
        ...(turn?.focusNodeId != null && { focusNodeId: turn.focusNodeId }),
      };
      try {
        onCommit(committed);
      } catch {
        // Notification failure cannot roll back an already committed revision.
      }
      return { result, transaction: committed };
    } catch (error) {
      return reject(
        error instanceof Error ? error.message : '模型补丁提交失败。',
      );
    }
  };
  return {
    modelRoot: workspace.model,
    runSensors: session.runSensors,
    beginReview: session.beginBatch,
    stageOperator: (request: McpPatchInput, revision: number) =>
      commit(request, revision),
    latestReport: session.latestReport,
    dispose: session.dispose,
    replace(input: LiveDeliveryInput) {
      input = parseLiveDeliveryInput(input);
      if (path.resolve(input.rootPath) !== rootPath)
        throw new Error('模型不属于当前项目。');
      const previous = session.snapshot();
      if (previous && input.revision <= previous.revision) return false;
      if (getTurn()) throw new Error('AI 正在编辑模型，请等待本轮结束。');
      session.replace(input);
      return true;
    },
    setCanvasSelection(selection: ModelSelection) {
      publishedSelection = selection;
    },
    prepareTurn(
      focus?: AgentTurnFocus,
      expectedRevision?: number,
    ): {
      selection: ModelSelection;
      focusNodeId: string | null;
      whatIf?: WhatIfFocusContext;
      rehearsalSteps?: ReadonlySet<string>;
      canvas: CanvasContext;
      emptyModel: boolean;
    } {
      const live = session.snapshot();
      if (expectedRevision !== undefined && live?.revision !== expectedRevision)
        throw new Error('画布修订版本已变化，请重试。');
      const graph = live && createDomainGraph(live.document);
      if (focus?.kind === 'what_if' && !graph)
        throw new Error('当前画布尚未同步，请重新选择推演步骤。');
      const rehearsal =
        focus?.kind === 'canvas' || focus?.kind === 'entities'
          ? focus.rehearsal
          : undefined;
      if (rehearsal && !graph)
        throw new Error('当前画布尚未同步，请重新选择演练范围。');
      const selection = focus
        ? turnSelection(focus, publishedSelection)
        : publishedSelection;
      return {
        selection,
        emptyModel: live?.document.entities.length === 0,
        focusNodeId: focus ? primaryNodeIdOf(selection) : null,
        rehearsalSteps:
          graph && rehearsal
            ? rehearsalStepsOf(rootPath, graph, rehearsal)
            : undefined,
        whatIf:
          focus?.kind === 'what_if' && graph
            ? buildWhatIfFocusContext(
                graph,
                focus,
                storyReadinessFor(rootPath, graph.document),
              )
            : undefined,
        canvas: graph
          ? canvasContextFor(rootPath, graph, selection)
          : { projectRoot: rootPath, selection, selectedEntities: [] },
      };
    },
    commitMcpPatch(
      patch: McpPatchInput,
      expectedRevision: number,
      context?: McpBridgeContext,
    ): McpWriteSettlement {
      const { result, transaction } = commit(patch, expectedRevision, context);
      if (!result.success)
        return {
          success: false as const,
          error: result.error,
          code: result.code,
        };
      const { appliedCommands, createdIds, createdEntities, operatorResult } =
        result;
      return {
        success: true as const,
        appliedCommands,
        createdIds,
        createdEntities,
        operatorResult,
        transaction,
      };
    },
    async requestSessionPatch(
      patch: McpPatchInput,
      sessionToken: string,
    ): Promise<McpPatchResult> {
      const turn = getTurn();
      const revision = session.snapshot()?.revision ?? 0;
      if (
        !turn?.running ||
        turn.sessionToken !== sessionToken ||
        turn.readOnly ||
        turn.controller.signal.aborted
      )
        return commit(patch, revision, { sessionToken }).result;
      const action = structuredClone(patch);
      if (
        approve &&
        !(await approve({
          taskId: turn.id,
          revision,
          patch: structuredClone(action),
          signal: turn.controller.signal,
        }))
      )
        return session.rejected('写入未获授权。').result;
      if (getTurn() !== turn) return session.rejected('本轮已结束。').result;
      return commit(action, revision, { sessionToken }).result;
    },
    async handleMcpRead(
      request: EvidenceMcpAppRequest,
      context: McpBridgeContext,
    ): Promise<EvidenceMcpAppResult | undefined> {
      const active = getTurn();
      const turn =
        context.sessionToken !== undefined &&
        active?.sessionToken === context.sessionToken
          ? active
          : null;
      const signal = turn?.controller.signal;
      signal?.throwIfAborted();
      switch (request.method) {
        case 'get_app_state':
          return session.client.getAppState({
            selection: turn?.canvas.selection ?? publishedSelection,
            whatIf: turn?.whatIf,
            storyReviewFocus: turn?.storyReviewFocus,
            reviewRequest: turn?.reviewRequest,
          });
        case 'get_domain_model':
          return session.client.getDomainModel(request);
        case 'get_model_history':
          return session.client.getModelHistory(request);
        case 'run_sensors':
        case 'get_api_diff':
          return session.client.readModelDiagnostics(request, signal);
        case 'run_stage_gate':
          return session.client.runStageGate(request);
        case 'get_api_topology':
          return session.client.getApiTopology();
        case 'get_api_network_next_hops':
          return session.client.getApiNetworkNextHops(request);
        case 'preview_openapi_contract':
          return session.client.previewOpenApiContract();
        default:
          return undefined;
      }
    },
  };
}
