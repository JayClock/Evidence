import {
  Button,
  Badge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
  KbdChord,
  cn,
} from '@evidence/desktop-ui-kit';
import { ChevronDown, ChevronUp, Sparkles, X } from 'lucide-react';
import {
  type AgentTurnFocus,
  type InquiryFocus,
  type RehearsalScope,
  type WhatIfFocus,
} from '@evidence/desktop-contracts/agentIpc';
import { focusOfSelection } from './focusOfSelection';
import {
  nextCardinality,
  roleificationIntent,
  type CanvasQuickMutatorActions,
} from '@evidence/desktop-contracts/canvas';
import {
  relationshipCapabilities,
  rehearsalPrefixPrompt,
  rehearsalRangeOf,
  type BusinessStoryProjection,
  type StoryScene,
  type DomainGraph,
} from '@evidence/model-core';
import {
  selectionOperators,
  type ModelSelection,
  type SelectionOperator,
} from '@evidence/model-session';
import {
  isParticipantEntity,
  isRoleEntity,
  isContractContext,
  isEvidenceEntity,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  type EntityAST,
} from '@evidence/schema';
import type { ReactNode } from 'react';

export interface SelectionActionsProps {
  engineeringLens: boolean;
  graph: DomainGraph;
  selection: ModelSelection;
  onQuickMutate?: CanvasQuickMutatorActions;
  onViewLedger?: () => void;
}

function CanvasSelectionActions({
  engineeringLens,
  graph,
  selection,
  onQuickMutate: quick,
  onViewLedger,
}: SelectionActionsProps) {
  if (selection.kind === 'relationship') {
    const edge = graph.getRelationship(selection.edgeId);
    if (!edge) return null;
    const { canSetCardinality } = relationshipCapabilities(graph, edge);
    return (
      <div
        role="group"
        aria-label="直接编辑"
        className="flex flex-wrap items-center gap-1"
      >
        {engineeringLens && canSetCardinality && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={!quick}
              >
                切换基数
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent aria-label="切换基数">
              <DropdownMenuGroup>
                {(['source', 'target'] as const).map((end) => (
                  <DropdownMenuItem
                    key={end}
                    onSelect={() =>
                      quick?.updateCardinality({
                        relationshipId: edge.id,
                        end,
                        cardinality: nextCardinality(
                          edge[
                            end === 'source'
                              ? 'sourceCardinality'
                              : 'targetCardinality'
                          ],
                        ),
                      })
                    }
                  >
                    {end === 'source' ? '切换起点基数' : '切换终点基数'}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={!quick}
          onClick={() => quick?.deleteSelection(selection)}
        >
          删除关系
        </Button>
      </div>
    );
  }
  if (
    selection.kind !== 'entities' ||
    selection.nodeIds.length !== 1 ||
    !engineeringLens ||
    !onViewLedger
  )
    return null;
  const entity = graph.getEntity(selection.primaryId);
  if (
    !entity ||
    !(
      entity.attributes?.some((attr) => attr.derivedByRuleRef) ||
      (isParticipantEntity(entity) && entity.kind === 'thing')
    )
  )
    return null;
  return (
    <Button type="button" variant="outline" size="xs" onClick={onViewLedger}>
      查看台账
    </Button>
  );
}

type IntentSuggestion = {
  title: string;
  prompt: string;
  readOnly?: true;
  rehearsal?: RehearsalScope;
};
const multiSelectionIntents: Record<
  SelectionOperator['operator'],
  IntentSuggestion
> = {
  link_channel_response: {
    title: '澄清本轮协商条款',
    prompt: '请核对选中的报价或反要约回应了上一轮的哪些条款。',
  },
  identify_subject_matter: {
    title: '澄清标的物属性',
    prompt: '请核对所选凭证涉及的标的物属性。',
  },
  bind_boundary_role: {
    title: '澄清边界职责',
    prompt: '请澄清所选凭证与边界角色间的职责。',
  },
  link_cross_context_evidence: {
    title: '澄清跨合同履约关系',
    prompt:
      '请核对所选履约确认间的业务依赖、提供方和引用方向，确认双方约定后再补齐跨合同履约关系。',
  },
  roleify_and_invert_dependency: {
    title: roleificationIntent.label,
    prompt: roleificationIntent.prompt,
  },
};
const multiSelectionSuggestion: IntentSuggestion = {
  title: '检查关系一致性',
  prompt: '请核对所选对象之间的业务关系与约束，并指出需要澄清的地方。',
};
const entitySuggestion: IntentSuggestion = {
  title: '澄清对象职责',
  prompt: '请读取所选对象，与我核对它在业务中的职责和关联。',
};
const fulfillmentPairSuggestion: IntentSuggestion = {
  title: '建立履约关系',
  prompt:
    '请核对所选履约请求和确认的业务含义、合同归属与完成条件，确认后再补齐履约关系。',
};
const expandContextSuggestion: IntentSuggestion = {
  title: '展开合约上下文',
  prompt:
    '请核对这个合约角色对应的外部协作约定，确认后再展开合约上下文并补齐核心合同与履约对。',
};
const whatIfSuggestions: readonly IntentSuggestion[] = [
  {
    title: '补齐违约补救分支',
    prompt:
      '请和我核对当前异常发生后谁向谁提出补救要求、如何确认完成，达成共识后再固化违约分支。',
  },
  {
    title: '质疑当前判定规则',
    prompt:
      '请和我核对当前判定是否符合双方实际约定。先澄清放行依据与确认凭据，获授权后再修订规则。',
  },
  {
    title: '探索违约与变化点',
    prompt: '请结合当前异常，核对违约约定、跨合同协作与可替换的确认方式。',
  },
];
const whatIfTriggerLabels = {
  missing_confirmation: '到期未交',
  late_confirmation: '超时确认',
  deficit: '量额不足',
  quality_failed: '结果不达标',
  missing_proof: '缺少佐证',
} satisfies Record<NonNullable<WhatIfFocus['triggerKind']>, string>;

function businessSuggestion(
  graph: DomainGraph,
  entity: EntityAST,
): IntentSuggestion | undefined {
  if (!isEvidenceEntity(entity)) return undefined;
  if (entity.kind === 'fulfillment_confirmation')
    return {
      title: '探索违约与变化点',
      prompt: '请核对这项履约的违约约定、跨合同协作与可替换的确认方式。',
    };
  if (
    entity.kind === 'other_evidence' &&
    graph.evidenceStageOf(entity) === 'fulfillment' &&
    (!entity.contextRef ||
      isContractContext(graph.getEntity(entity.contextRef))) &&
    !graph
      .outgoing(entity.id)
      .some(
        (edge) =>
          edge.terminalRemedyKind ||
          graph.getEntity(edge.targetRef)?.kind === 'fulfillment_request',
      )
  )
    return {
      title: '拆分为履约对',
      prompt:
        '请确认这张凭证对应的业务请求和交付事实，再用 split_evidence_to_pair 形成履约对。',
    };
  return {
    title: '澄清权责与时限',
    prompt:
      '请先读取所选凭证，核对谁向谁主张什么、交付什么、何时算完成。本轮只提问，不修改模型。',
  };
}

function suggestionsFor(
  graph: DomainGraph,
  focus: InquiryFocus,
  engineeringLens: boolean,
): readonly IntentSuggestion[] {
  if (focus.kind === 'relationship') {
    const edge = graph.getRelationship(focus.edgeId);
    if (!edge) return [];
    return engineeringLens && relationshipCapabilities(graph, edge).canRoleify
      ? [multiSelectionIntents.roleify_and_invert_dependency]
      : [
          {
            title: '澄清关系约束',
            prompt: '请根据所选关系的起止对象和业务约定，与我核对关系约束。',
          },
        ];
  }
  const entities = focus.nodeIds.flatMap((id) => graph.getEntity(id) ?? []);
  if (entities.length > 1) {
    const suggestions = selectionOperators(graph, entities).map(
      ({ operator }) => multiSelectionIntents[operator],
    );
    if (suggestions.length) return suggestions;
    return entities.length === 2 &&
      entities.some(isFulfillmentRequest) &&
      entities.some(isFulfillmentConfirmation)
      ? [fulfillmentPairSuggestion]
      : [multiSelectionSuggestion];
  }
  const entity = entities[0];
  if (!entity) return [];
  if (
    isRoleEntity(entity) &&
    entity.kind === 'context' &&
    !graph
      .incoming(entity.id)
      .some(
        (edge) =>
          edge.kind === 'plays_role' &&
          isContractContext(graph.getEntity(edge.sourceRef)),
      )
  )
    return [expandContextSuggestion];
  const business = businessSuggestion(graph, entity);
  const suggestions = business ? [business] : [];
  if (
    engineeringLens &&
    entity.attributes?.some((attr) => attr.derivedByRuleRef)
  )
    suggestions.push({
      title: '抽离领域计算器',
      prompt:
        '请核对所选对象的派生字段、输入和计算规则。请将确认过的计算职责抽离为领域角色，记录输入、结果与推导规则。',
    });
  else if (engineeringLens && entity.kind === 'fulfillment_confirmation')
    suggestions.push({
      title: '补齐关键数据来源',
      prompt: '请核对这张确认中的关键字段和可验证的数据来源。',
    });
  return suggestions.length ? suggestions : [entitySuggestion];
}

export function canvasSuggestionsFor(
  graph: DomainGraph,
  focus: AgentTurnFocus,
  engineeringLens: boolean,
  story?: BusinessStoryProjection,
  scene?: StoryScene,
): readonly IntentSuggestion[] {
  if (focus.kind === 'what_if') return whatIfSuggestions;
  const progress = story?.prefixProgress;
  const rehearsal = rehearsalRangeOf(progress);
  const onReceipt =
    focus.kind === 'entities' &&
    focus.nodeIds.length === 1 &&
    focus.nodeIds[0] === scene?.activity.workObject.entityId;
  if (focus.kind !== 'canvas') {
    const spatial = suggestionsFor(graph, focus, engineeringLens);
    const slot = onReceipt
      ? scene?.gapSlots?.find(
          ({ category }) => engineeringLens || category === 'example',
        )
      : undefined;
    if (!story || !slot) return spatial.slice(0, 2);
    const suggestion = {
      title: slot.label,
      prompt: gapSlotPrompt(story.flowId, slot),
    };
    if (slot.category === 'modeling')
      return [{ ...suggestion, readOnly: true }, ...spatial.slice(0, 1)];
    if (
      rehearsal &&
      slot.stepSequence >= rehearsal.fromStep &&
      slot.stepSequence <= rehearsal.toStep
    )
      return [
        {
          ...suggestion,
          prompt:
            slot.stepSequence === rehearsal.fromStep
              ? suggestion.prompt
              : rehearsalPrefixPrompt(
                  story.flowId,
                  rehearsal.fromStep,
                  slot.stepSequence,
                ),
          rehearsal: {
            flowId: story.flowId,
            fromStep: rehearsal.fromStep,
            toStep: slot.stepSequence,
          },
        },
        ...spatial.slice(0, 1),
      ];
    return spatial.slice(0, 2);
  }
  if (graph.document.entities.length > 0 && !graph.document.stories.length)
    return [
      {
        title: '把当前骨架固化为首条业务流',
        prompt:
          '请按现有主线凭证及已知角色顺序调用 create_story，为故事步骤补齐自洽的模拟时点、实例值和旁白。',
      },
      {
        title: '按结构走查逐项填平缺口',
        prompt:
          '请沿结构走查核对权责、确认凭证和数据来源，先澄清一个最影响业务闭环的缺口。',
      },
    ];
  if (story && rehearsal)
    return [
      {
        title: `为前 ${rehearsal.toStep} 步拟定模拟演练数据`,
        prompt: rehearsalPrefixPrompt(
          story.flowId,
          rehearsal.fromStep,
          rehearsal.toStep,
        ),
        rehearsal: { flowId: story.flowId, ...rehearsal },
      },
    ];
  const frontier = progress?.frontierStepSequence;
  if (
    story &&
    engineeringLens &&
    progress?.frontierCategory === 'modeling' &&
    frontier !== undefined
  ) {
    const slot = story.gapSlots.find(
      ({ stepSequence, category }) =>
        stepSequence === frontier && category === 'modeling',
    );
    return [
      {
        title: `澄清第 ${frontier} 步规范缺口`,
        prompt: slot
          ? gapSlotPrompt(story.flowId, slot)
          : `请只读核对当前业务流第 ${frontier} 步的模型规范缺口，不猜测或擅自补写。`,
        readOnly: true,
      },
    ];
  }
  return graph.document.entities.length === 0
    ? [
        {
          title: '描述业务流程起草',
          prompt:
            '请引导我描述这项业务的流转过程，先核对参与角色、关键凭证与主要履约闭环。',
        },
        {
          title: '导入业务文档自动成图与故事',
          prompt:
            '请引导我提供业务资料，根据原文起草可审阅的故事或旅程，配上模拟演练数据。',
        },
      ]
    : [
        {
          title: '全图一致性体检',
          prompt: '请对当前画布运行一致性体检，指出缺失的履约闭环。',
        },
        {
          title: '探索违约与异常分支',
          prompt: '请和我核对当前模型中未覆盖的违约与异常场景。',
        },
      ];
}

export function gapSlotPrompt(
  flowId: string,
  {
    stepSequence,
    entityId,
    kind,
    suggestedPrompt,
  }: BusinessStoryProjection['gapSlots'][number],
) {
  const focus = { flowId, stepSequence, entityId, kind };
  return `请先调用 get_canvas_focus_context，传入 gapSlotFocus: ${JSON.stringify(focus)}，读取目标步骤和当前缺口。${suggestedPrompt}`;
}

export function canvasFocusLabel(graph: DomainGraph, focus: AgentTurnFocus) {
  if (focus.kind === 'canvas') return '全局画布';
  if (focus.kind === 'what_if') {
    const label = graph.getEntity(focus.entityId)?.label ?? focus.entityId;
    const trigger = focus.triggerKind && whatIfTriggerLabels[focus.triggerKind];
    return `异常推演 · ${label}${trigger ? `（${trigger}）` : ''}`;
  }
  if (focus.kind === 'relationship')
    return graph.getRelationship(focus.edgeId)?.label ?? focus.edgeId;
  return focus.nodeIds.length === 1
    ? (graph.getEntity(focus.nodeIds[0])?.label ?? focus.nodeIds[0])
    : `已选 ${focus.nodeIds.length} 个对象`;
}

const canvasFocus = { kind: 'canvas' } as const;

export function CanvasIntentBar({
  composerSlot,
  inline = false,
  accessory,
  empty = false,
  threadOpen = false,
  hasMessages = false,
  onToggleThread,
  activeWhatIfFocus,
  onDismissWhatIfFocus,
  panelId,
  ...actions
}: SelectionActionsProps & {
  composerSlot: ReactNode;
  inline?: boolean;
  accessory?: ReactNode;
  empty?: boolean;
  threadOpen?: boolean;
  hasMessages?: boolean;
  onToggleThread?: () => void;
  activeWhatIfFocus?: WhatIfFocus | null;
  onDismissWhatIfFocus?: (focus: WhatIfFocus) => void;
  panelId: string;
}) {
  const { selection, graph } = actions;
  const focus = activeWhatIfFocus ?? focusOfSelection(selection);
  const label = canvasFocusLabel(graph, focus ?? canvasFocus);
  const focusChipLabel =
    focus &&
    (focus.kind === 'relationship' ||
      (focus.kind === 'entities' && focus.nodeIds.length === 1))
      ? `已选 · ${label}`
      : label;
  const multiline = empty && !hasMessages;
  return (
    <section
      aria-label={focus ? '选区意图' : '画布意图栏'}
      data-canvas-control=""
      data-evidence-capture-hide=""
      className={cn(
        'pointer-events-auto bg-surface',
        !inline && 'rounded-xl border border-border-strong shadow-hud',
        multiline ? 'p-4' : 'px-3 py-2',
      )}
    >
      {multiline ? (
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles
              aria-hidden="true"
              className="size-4 shrink-0 text-primary"
            />
            从业务场景起草领域故事
          </h2>
          <KbdChord chord="⌘+Shift+K" />
        </div>
      ) : (
        <div className="mb-1.5 flex flex-wrap items-start gap-2">
          <div className="flex min-w-0 flex-[1_1_15rem] flex-wrap items-center gap-1.5">
            <Badge
              variant={
                focus?.kind === 'what_if'
                  ? 'warning'
                  : focus
                    ? 'info'
                    : 'secondary'
              }
              className="max-w-full"
              title={activeWhatIfFocus?.triggerSummary ?? focusChipLabel}
            >
              <span className="min-w-0 wrap-anywhere whitespace-normal">
                {focusChipLabel}
              </span>
              {activeWhatIfFocus && onDismissWhatIfFocus && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="移除异常推演焦点"
                  onClick={(event) => {
                    event.currentTarget
                      .closest('[data-canvas-control]')
                      ?.querySelector<HTMLElement>('[data-canvas-composer]')
                      ?.focus({ preventScroll: true });
                    onDismissWhatIfFocus(activeWhatIfFocus);
                  }}
                >
                  <X aria-hidden="true" className="size-3" />
                </Button>
              )}
            </Badge>
            {focus && focus.kind !== 'what_if' && (
              <CanvasSelectionActions {...actions} />
            )}
          </div>
          {accessory}
          {(inline || hasMessages || threadOpen || activeWhatIfFocus) &&
            onToggleThread && (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                className={cn(
                  'ms-auto shrink-0',
                  threadOpen ? 'bg-muted' : 'bg-accent text-primary',
                )}
                aria-controls={panelId}
                aria-expanded={threadOpen}
                data-canvas-thread-toggle=""
                onClick={onToggleThread}
              >
                {threadOpen ? (
                  <ChevronDown aria-hidden />
                ) : (
                  <ChevronUp aria-hidden />
                )}
                {threadOpen ? '收起对话' : '展开对话'}
              </Button>
            )}
        </div>
      )}
      {composerSlot}
    </section>
  );
}
