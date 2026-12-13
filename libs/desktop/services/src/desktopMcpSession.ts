import { randomUUID } from 'node:crypto';
import path from 'node:path';
import type {
  AgentTurnFocus,
  CanvasContext,
  McpWriteSettlement,
  PatchTransaction,
  RehearsalScope,
} from '@evidence/desktop-contracts/agentIpc';
import type { LiveDeliveryInput } from '@evidence/desktop-contracts/delivery';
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
  readDeliverySelection,
  readModelDirectory,
  workspacePaths,
} from '@evidence/model-io';
import {
  canonicalStepRef,
  equalJsonData,
  StoryStepASTSchema,
  type StoryStepAST,
} from '@evidence/schema';
import { parseLiveDeliveryInput } from './liveDeliveryPreview.js';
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

function stepSpecification({
  asOf: _asOf,
  values: _values,
  narration: _narration,
  ...spec
}: StoryStepAST) {
  return spec;
}

type ActiveTurn = {
  id: string;
  canvas: CanvasContext;
  focusNodeId: string | null;
  readOnly: boolean;
  rehearsalSteps?: ReadonlySet<string>;
  whatIf?: WhatIfFocusContext;
  storyReviewFocus?: StoryReviewFocus;
  controller: AbortController;
  sessionToken?: string;
  running: boolean;
};

export function createDesktopMcpSession({
  rootPath,
  sensors,
  publishReport,
  getTurn,
  onCommit,
}: {
  rootPath: string;
  sensors?: Pick<SensorsEngine, 'runFullSensors'>;
  publishReport: (report: SensorReport) => void;
  getTurn: () => ActiveTurn | null;
  onCommit: (transaction: PatchTransaction) => void;
}) {
  const workspace = workspacePaths(rootPath);
  const session = createInProcessMcpSession({
    rootPath,
    modelRoot: workspace.model,
    sensors,
    publishReport,
    deliverySelection: () => readDeliverySelection(rootPath),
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
      if (turn?.rehearsalSteps) {
        if (command.operator !== 'upsert_story_step')
          return reject('拟样轮次只能修改已有步骤的演练数据。');
        const { storyId, step: input } = command.input;
        const step = StoryStepASTSchema.parse(input);
        const original = session
          .snapshot()
          ?.document.stories.find(({ id }) => id === storyId)
          ?.steps.find(({ id }) => id === step.id);
        if (
          !original ||
          !turn.rehearsalSteps.has(canonicalStepRef(storyId, step.id))
        )
          return reject('步骤不在本轮选定的演练缺口范围内。');
        if (
          !equalJsonData(stepSpecification(original), stepSpecification(step))
        )
          return reject('拟样轮次只能修改 asOf、values 或必要旁白。');
      }
      const whatIf = turn?.whatIf;
      if (
        command?.operator === 'record_breach_outcome' &&
        whatIf &&
        whatIf.source !== 'structural' &&
        command.input?.requestRef === whatIf.request.id
      ) {
        const { forkSource } = command.input;
        if (
          forkSource &&
          (forkSource.storyId !== whatIf.forkSource.storyId ||
            forkSource.stepId !== whatIf.forkSource.stepId)
        )
          throw new Error('违约分支的起点与当前推演步骤不一致。');
        const triggerAsOf = whatIf.forkSource.asOf;
        const asOf = forkSource?.asOf ?? triggerAsOf;
        if (asOf && triggerAsOf && Date.parse(asOf) < Date.parse(triggerAsOf))
          throw new Error('违约分支首步的业务时点不能早于当前推演的触发时点。');
        request = {
          ...request,
          command: {
            ...command,
            input: {
              ...command.input,
              forkSource: {
                ...forkSource,
                ...whatIf.forkSource,
                ...(asOf !== undefined && { asOf }),
              },
            },
          },
        };
      }
      const { result, transaction } = session.commitPatch(
        request,
        expectedRevision,
        turn ? 'agent' : 'mcp',
      );
      if (!transaction) return { result, transaction: undefined };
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
      return commit(patch, session.snapshot()?.revision ?? 0, { sessionToken })
        .result;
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
