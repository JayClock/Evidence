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
import { createReadStoryProjection } from '@evidence/api';
import type { SensorsEngine } from '@evidence/sensors';
import {
  buildWhatIfFocusContext,
  type WhatIfFocusContext,
} from '@evidence/fulfillment';
import {
  createDomainGraph,
  indexStoryReview,
  projectDisputeEvidenceChain,
  projectModelStories,
  rehearsalRangeOf,
  type DomainGraph,
  type SensorReport,
} from '@evidence/model-core';
import {
  createReadStorySynthesizer,
  describeSelectionContext,
  matchesCanvasFocus,
  primaryNodeIdOf,
  findEntityByRef,
  type MaintainReads,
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
  configForModelDirectory,
  openWorkspace,
  readModelDirectory,
  workspacePaths,
} from '@evidence/model-io';
import {
  canonicalStepRef,
  equalJsonData,
  isRecord,
  type DomainModelDocument,
} from '@evidence/schema';
import type { WorkspaceEditor } from './editor.js';
import { parseLiveDeliveryInput } from './liveInput.js';
import { validateReviewedDecisions, type ReviewWrite } from './reviewTurn.js';
import { readDelivery } from './readDelivery.js';
import { storyReadinessFor } from './storyService.js';
import {
  validateTurnWriteScope,
  type GuidedWriteAuthorization,
  type TurnWriteScope,
} from './turnWriteScope.js';

function requiresGuidedConfirmation(
  command: McpPatchInput['command'],
  document: DomainModelDocument | undefined,
) {
  switch (command.operator) {
    case 'delete_entities':
    case 'delete_relationships':
    case 'delete_stories':
    case 'rename_ubiquitous_term':
    case 'roleify_and_invert_dependency':
      return true;
    case 'rename_flow':
      return command.input.rename.mode === 'id';
    case 'mutate_rules':
      return Boolean(command.input.removeIds?.length);
    case 'upsert_entities':
      return command.input.entities.some(
        ({ attributes, capabilities, transform }) =>
          attributes?.remove?.length ||
          capabilities?.remove?.length ||
          transform,
      );
    case 'upsert_stories':
      return (
        (command.input.descriptions?.length ?? 0) > 1 ||
        command.input.descriptions?.some(
          ({ description }) => description === null,
        ) ||
        command.input.stories?.some((item) => {
          if (item.kind !== 'fulfillment') return false;
          if (item.story) {
            const replacement = item.story;
            return document?.stories
              .find(({ id }) => id === replacement.id)
              ?.steps.some(({ id, values }) => {
                const step = replacement.steps.find((step) => step.id === id);
                const nextValues = step?.values;
                return (
                  !step ||
                  Object.keys(values).some(
                    (name) =>
                      !isRecord(nextValues) || !Object.hasOwn(nextValues, name),
                  )
                );
              });
          }
          return (
            item.steps?.remove?.length ||
            item.steps?.upsert?.some(
              (step) =>
                step.removeValues?.length || step.replaceValues !== undefined,
            )
          );
        })
      );
    default:
      return false;
  }
}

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
  if (
    focus.kind === 'canvas' &&
    (focus.reviewDiscussion || focus.reviewExecution)
  )
    return { kind: 'none' };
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
  guidedAuthorization?: GuidedWriteAuthorization;
  writeScope?: TurnWriteScope;
  rehearsalSteps?: ReadonlySet<string>;
  whatIf?: WhatIfFocusContext;
  storyReviewFocus?: StoryReviewFocus;
  review?: ReviewWrite;
  controller: AbortController;
  readonly sessionToken?: string;
  readonly running: boolean;
};

export function createRuntimeMcpSession({
  rootPath,
  implementationSnapshot,
  sensors,
  publishReport,
  getTurn,
  approve,
  writePolicy = approve ? 'approve-each-write' : 'session-authorized',
  onCommit,
}: {
  rootPath: string;
  implementationSnapshot?: WorkspaceEditor['implementationSnapshot'];
  sensors?: Pick<SensorsEngine, 'runFullSensors'>;
  publishReport: (report: SensorReport) => void;
  getTurn: () => ActiveTurn | null;
  approve?: (request: {
    taskId: string;
    revision: number;
    patch: McpPatchInput;
    signal: AbortSignal;
  }) => Promise<boolean>;
  writePolicy?: 'approve-each-write' | 'session-authorized';
  onCommit: (transaction: PatchTransaction) => void;
}) {
  const workspace = workspacePaths(rootPath);
  const getDeliveryPolicy = () =>
    configForModelDirectory(workspace.model).delivery;
  const maintainReads: MaintainReads = createReadStorySynthesizer(
    createReadStoryProjection(getDeliveryPolicy),
  );
  const session = createInProcessMcpSession({
    getDeliveryPolicy,
    maintainReads,
    rootPath,
    modelRoot: workspace.model,
    implementationSnapshot,
    sensors,
    publishReport,
    storyReadiness: (document) => storyReadinessFor(rootPath, document),
    loadSavedDelivery: () => readDelivery(openWorkspace(rootPath).model),
    stageGateUsesSavedSources: true,
    loadDocument: async () =>
      (await readModelDirectory(openWorkspace(rootPath).model)).document,
  });
  let publishedSelection: ModelSelection = { kind: 'none' };
  const requiresWriteApproval = (turn: ActiveTurn) =>
    !!turn.review || writePolicy === 'approve-each-write';

  const commit = (
    request: McpPatchInput,
    expectedRevision: number,
    {
      sessionToken,
      operationId,
    }: McpBridgeContext & { operationId?: string } = {},
    validateOnly = false,
  ) => {
    const turn = getTurn();
    const review = turn?.review;
    const reject = (
      error: string,
      requiredAction?: string,
      code = 'review.required',
    ) => {
      if (review && !validateOnly) review.rejected = true;
      return {
        result: session.rejected(
          error,
          code,
          requiredAction ? { code, requiredAction } : undefined,
        ).result,
        transaction: undefined,
      };
    };
    if (
      sessionToken !== undefined &&
      (!turn?.running ||
        sessionToken !== turn.sessionToken ||
        turn.controller.signal.aborted)
    )
      return {
        result: session.rejected(
          '访谈已结束或取消，未提交模型变更。',
          'request.cancelled',
        ).result,
        transaction: undefined,
      };
    if (turn && sessionToken === undefined)
      return {
        result: session.rejected(
          'AI 正在编辑模型，请等待本轮结束。',
          'service.busy',
        ).result,
        transaction: undefined,
      };
    if (turn?.readOnly)
      return reject(
        '本轮探问只读，未提交模型变更。',
        '请用户开启可编辑轮次并确认实际变更。',
        'WRITE_SCOPE_READ_ONLY',
      );
    const scope = turn?.writeScope;
    if (
      scope &&
      (expectedRevision !== scope.revision ||
        session.snapshot()?.revision !== scope.revision)
    )
      return reject(
        '本轮授权的模型修订已变化，请核对当前版本后发起新请求。',
        undefined,
        'WRITE_SCOPE_STALE',
      );
    try {
      const command = request.command;
      if (
        scope?.remove ||
        (turn?.guidedAuthorization?.kind === 'confirmed' &&
          command.operator === 'delete_stories')
      ) {
        if (
          !scope?.remove ||
          command.operator !== 'delete_stories' ||
          command.input.cascade ||
          command.input.deleteJourneys ||
          command.input.recycleDomainRefs?.length ||
          (command.input.storyIds?.length ?? 0) +
            (command.input.journeyIds?.length ?? 0) !==
            scope.targets.length ||
          !scope.targets.every(({ type, id }) =>
            (type === 'journey'
              ? command.input.journeyIds
              : command.input.storyIds
            )?.includes(id),
          )
        )
          return reject(
            '本轮只允许删除逐项确认的故事或旅程，不能扩大清理范围。',
            undefined,
            'WRITE_SCOPE_VIOLATION',
          );
      }
      if (
        turn?.guidedAuthorization?.kind === 'draft' &&
        requiresGuidedConfirmation(command, session.snapshot()?.document)
      )
        return reject(
          '删除、批量修改或其他高影响变更须先说明影响并取得确认，未提交模型变更。',
          undefined,
          'WRITE_SCOPE_CONFIRMATION_REQUIRED',
        );
      if (review?.rejected) return reject('本轮审阅已失效，请重新核对。');
      if (review?.rewrite) {
        if (
          review.applied ||
          (command.operator !== 'mutate_rules' &&
            command.operator !== 'resolve_assumptions')
        )
          return reject('本轮只能保存已预览的规则和所选决议。');
        if (command.operator === 'mutate_rules') {
          const { upsert, removeIds } = command.input;
          const approved = review.rewrite.expressions;
          if (
            removeIds?.length ||
            !upsert?.length ||
            upsert.some(
              (entry) =>
                !('ruleId' in entry) ||
                !approved.has(entry.ruleId) ||
                !equalJsonData(entry.patch, {
                  expression: approved.get(entry.ruleId),
                }),
            )
          )
            return reject('规则变更超出已确认的表达式范围。');
        }
        if (
          command.operator === 'resolve_assumptions' &&
          !equalJsonData(
            session.snapshot()?.document.rules,
            review.rewrite.document.rules,
          )
        )
          return reject('请先完整保存已预览的规则变更。');
      }
      if (
        review?.request.kind === 'dispute' &&
        command.operator !== 'upsert_dispute_playbacks'
      )
        return reject('举证核对只能记录所选争议的来源。');
      if (
        command.operator === 'review_dispute' ||
        command.operator === 'rename_ubiquitous_term'
      )
        return reject('该操作由工作台执行。');
      if (
        review?.applied &&
        ['resolve_assumptions', 'spawn_variation_story'].includes(
          command.operator,
        )
      )
        return reject('本轮已记录所选业务动作。');
      if (command.operator === 'resolve_assumptions') {
        const decision = review?.request;
        if (
          decision?.kind !== 'assumption' ||
          !['select_alternative', 'override'].includes(
            decision.resolution.action,
          ) ||
          !equalJsonData(command.input.resolutions, [decision.resolution])
        )
          return reject(
            '请先在审核台选择需要改写的业务口径。',
            '请用户在审核台选择业务口径。',
          );
      }
      if (command.operator === 'spawn_variation_story') {
        const decision = review?.request;
        if (
          decision?.kind !== 'variation' ||
          command.input.sourceStoryId !== decision.storyId ||
          command.input.variationKind !== decision.variationKind
        )
          return reject(
            '请先在审核台选择第二例子的变化点。',
            '请用户在审核台选择变化点。',
          );
      }
      if (
        command.operator === 'upsert_dispute_playbacks' &&
        review?.request.kind === 'dispute'
      ) {
        const { disputeId, targetStepRef, fieldName } = review.request;
        const [item] = command.input.disputes;
        const before = session.snapshot()?.document;
        if (
          review.applied ||
          command.input.disputes.length !== 1 ||
          !item ||
          !before
        )
          return reject('本轮只核对所选争议。');
        const previous = before.disputes?.find(({ id }) => id === item.id);
        const graph = createDomainGraph(before);
        const index = indexStoryReview(before, graph);
        if (disputeId) {
          if (item.id !== disputeId || !previous)
            return reject('本轮只核对所选争议。');
          const { evidenceChain } = item;
          if (
            !equalJsonData(
              { ...previous, evidenceChain, status: item.status },
              item,
            ) ||
            !equalJsonData(
              previous.evidenceChain,
              evidenceChain.slice(0, previous.evidenceChain.length),
            )
          )
            return reject('补证必须保留原主张、原来源与引用值。');
          const allowedSteps = new Set([
            ...previous.evidenceChain.map(({ stepRef }) =>
              canonicalStepRef(stepRef.storyId, stepRef.stepId),
            ),
            ...(previous.fieldTarget
              ? [
                  canonicalStepRef(
                    previous.fieldTarget.targetStepRef.storyId,
                    previous.fieldTarget.targetStepRef.stepId,
                  ),
                ]
              : []),
          ]);
          const existing = new Set(
            previous.evidenceChain.map(({ stepRef, proofField }) =>
              JSON.stringify([stepRef.storyId, stepRef.stepId, proofField]),
            ),
          );
          for (const source of projectDisputeEvidenceChain(index, item).slice(
            previous.evidenceChain.length,
          )) {
            const { stepRef, proofField, proofValue, status } = source;
            const key = JSON.stringify([
              stepRef.storyId,
              stepRef.stepId,
              proofField,
            ]);
            if (
              !allowedSteps.has(
                canonicalStepRef(stepRef.storyId, stepRef.stepId),
              ) ||
              existing.has(key) ||
              proofValue === undefined ||
              status !== 'supported'
            )
              return reject('新增举证须来自同一事项中可核对的真实凭证。');
            existing.add(key);
          }
        } else if (targetStepRef && fieldName) {
          if (
            previous ||
            (item.fieldTarget &&
              !equalJsonData(item.fieldTarget, { targetStepRef, fieldName })) ||
            !item.evidenceChain.every(
              ({ stepRef, proofField }) =>
                stepRef.storyId === targetStepRef.storyId &&
                stepRef.stepId === targetStepRef.stepId &&
                proofField === fieldName,
            ) ||
            item.evidenceChain.length !== 1 ||
            projectDisputeEvidenceChain(index, item).some(
              ({ status, proofValue }) =>
                proofValue !== undefined && status !== 'supported',
            )
          )
            return reject('新争议须指向尚未质询的真实字段及对应的证据。');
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
        } else {
          return reject('请选择要质询的步骤字段。');
        }
      }
      if (turn?.rehearsalSteps) {
        if (command.operator !== 'upsert_stories')
          return reject('拟样轮次只能修改已有步骤的演练数据。');
        const {
          stories,
          journeys,
          descriptions,
          assumptions,
          disputePlaybacks,
        } = command.input;
        const document = session.snapshot()?.document;
        if (
          !stories?.length ||
          journeys?.length ||
          descriptions?.length ||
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
        validateOnly,
        turn
          ? (before, after) =>
              (scope && validateTurnWriteScope(scope, before, after)) ??
              validateReviewedDecisions(
                before,
                after,
                turn.guidedAuthorization?.kind === 'confirmed'
                  ? turn.guidedAuthorization.changes
                  : undefined,
                review?.rewrite,
                command.operator === 'resolve_assumptions' &&
                  review?.request.kind === 'assumption'
                  ? review.request.resolution.id
                  : undefined,
              )
          : undefined,
      );
      if (validateOnly) return { result, transaction: undefined };
      if (!result.success && review) review.rejected = true;
      if (!transaction) return { result, transaction: undefined };
      if (
        review &&
        ['resolve_assumptions', 'spawn_variation_story'].includes(
          command.operator,
        )
      )
        review.applied = true;
      if (
        review?.request.kind === 'variation' &&
        command.operator === 'upsert_stories' &&
        command.input.journeys?.length
      ) {
        const decision = review.request;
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
          review.applied = true;
      }
      if (
        review?.request.kind === 'dispute' &&
        command.operator === 'upsert_dispute_playbacks'
      )
        review.applied = true;
      const committed: PatchTransaction = {
        ...transaction,
        id: operationId ?? randomUUID(),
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
        'operator.unknownFailure',
      );
    }
  };
  return {
    modelRoot: workspace.model,
    runSensors: session.runSensors,
    maintainReads,
    beginReview: session.beginBatch,
    snapshot: session.snapshot,
    stageOperator: (
      request: McpPatchInput,
      revision: number,
      operationId?: string,
    ) => commit(request, revision, { operationId }),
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
      const turn = getTurn();
      if (
        context?.sessionToken !== undefined &&
        turn?.running &&
        turn.sessionToken === context.sessionToken &&
        !turn.readOnly &&
        requiresWriteApproval(turn)
      ) {
        if (turn.review) turn.review.rejected = true;
        return {
          success: false,
          error: '写入未获授权。',
          code: 'review.required',
        };
      }
      const { result, transaction } = commit(patch, expectedRevision, context);
      if (!result.success)
        return {
          success: false as const,
          error: result.error,
          code: result.code,
          ...(result.target && { target: result.target }),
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
      requestSignal?: AbortSignal,
      operationId?: string,
    ): Promise<McpPatchResult> {
      const context = { sessionToken, operationId };
      const turn = getTurn();
      const revision = session.snapshot()?.revision ?? 0;
      if (
        !turn?.running ||
        turn.sessionToken !== sessionToken ||
        turn.readOnly ||
        turn.controller.signal.aborted
      )
        return commit(patch, revision, context).result;
      if (requestSignal?.aborted) {
        if (turn.review) turn.review.rejected = true;
        return session.rejected('写入请求已取消。', 'request.cancelled').result;
      }
      if (turn.writeScope && revision !== turn.writeScope.revision)
        return commit(patch, revision, context).result;
      if (turn.review?.rejected)
        return session.rejected(
          '本轮审阅已失效，请重新核对。',
          'review.required',
        ).result;
      if (!requiresWriteApproval(turn))
        return commit(patch, revision, context).result;
      if (!approve) {
        if (turn.review) turn.review.rejected = true;
        return session.rejected('写入未获授权。', 'review.required').result;
      }
      const action = structuredClone(patch);
      const signal = requestSignal
        ? AbortSignal.any([turn.controller.signal, requestSignal])
        : turn.controller.signal;
      const decision = Promise.withResolvers<boolean>();
      const expire = () => {
        if (turn.review) turn.review.rejected = true;
        decision.resolve(false);
      };
      signal.addEventListener('abort', expire, { once: true });
      let allow: boolean;
      try {
        void approve({
          taskId: turn.id,
          revision,
          patch: structuredClone(action),
          signal,
        }).then(decision.resolve, decision.reject);
        allow = await decision.promise;
      } catch {
        allow = false;
      } finally {
        signal.removeEventListener('abort', expire);
      }
      if (!allow || signal.aborted) {
        if (turn.review) turn.review.rejected = true;
        return signal.aborted
          ? session.rejected('写入请求已取消。', 'request.cancelled').result
          : session.rejected('写入未获授权。', 'review.required').result;
      }
      if (getTurn() !== turn)
        return session.rejected('本轮已结束。', 'request.cancelled').result;
      return commit(action, revision, context).result;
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
            reviewRequest: turn?.review?.request,
          });
        case 'get_domain_model':
          return session.client.getDomainModel(request);
        case 'get_model_history':
          return session.client.getModelHistory(request);
        case 'preflight_model_operator': {
          const revision = session.snapshot()?.revision ?? 0;
          const { result } = commit(request.request, revision, context, true);
          return {
            value:
              result.success && turn && requiresWriteApproval(turn)
                ? session.rejected(
                    '写入前须取得用户授权。',
                    'review.required',
                    {
                      code: 'review.required',
                      requiredAction: '请用户审核并授权本次变更。',
                    },
                  ).result
                : result,
          };
        }
        case 'run_sensors':
        case 'get_api_diff':
        case 'get_implementation_context':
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
