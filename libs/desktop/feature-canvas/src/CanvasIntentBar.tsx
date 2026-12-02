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
} from '@evidence-poc/desktop-ui-kit';
import { ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import {
  focusOfSelection,
  type AgentTurnFocus,
  type InquiryFocus,
} from '@evidence-poc/desktop-contracts/agentIpc';
import {
  nextCardinality,
  type CanvasAiIntent,
  type CanvasQuickMutatorActions,
} from '@evidence-poc/desktop-contracts/canvas';
import {
  relationshipCapabilities,
  selectionOperators,
  type DomainGraph,
  type ModelSelection,
  type SelectionOperator,
} from '@evidence-poc/evidence-model-core';
import {
  evidenceStageOf,
  isEvidenceEntity,
  type EntityAST,
} from '@evidence-poc/evidence-schema';
import {
  CanvasPromptForm,
  type CanvasComposerControls,
} from './CanvasPromptForm';
import { ResponsibleRoleMenu } from './ResponsibleRoleMenu';

export interface SelectionActionsProps {
  showDelete?: boolean;
  devMode: boolean;
  graph: DomainGraph;
  selection: ModelSelection;
  onQuickMutate?: CanvasQuickMutatorActions;
  onViewLedger?: () => void;
}

type SelectionOperatorName = SelectionOperator['operator'];

const businessOperator = (operator: SelectionOperatorName) =>
  operator === 'link_proposal_to_rfp' || operator === 'identify_subject_matter';

const selectionLabels: Record<SelectionOperatorName, string> = {
  link_proposal_to_rfp: '关联报价与询价',
  identify_subject_matter: '绑定为标的物',
  bind_boundary_role: '绑定边界角色',
  link_cross_context_evidence: '建立跨合同直连',
  roleify_and_invert_dependency: '角色化并反转依赖',
};

export function CanvasSelectionActions({
  showDelete = true,
  devMode,
  graph,
  selection,
  onQuickMutate: quick,
  onViewLedger,
}: SelectionActionsProps) {
  const remove = (label: string) =>
    showDelete && (
      <Button
        type="button"
        variant="ghost"
        size="xs"
        disabled={!quick}
        onClick={() => quick?.deleteSelection(selection)}
      >
        {label}
      </Button>
    );
  if (selection.kind === 'relationship') {
    const edge = graph.getRelationship(selection.edgeId);
    if (!edge) return null;
    const { canSetCardinality } = relationshipCapabilities(graph, edge);
    return (
      <>
        {devMode && canSetCardinality && (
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
        {remove('删除关系')}
      </>
    );
  }
  if (selection.kind !== 'entities') return null;
  const entities = selection.nodeIds.flatMap((id) => graph.getEntity(id) ?? []);
  if (entities.length > 1)
    return (
      <>
        {selectionOperators(graph, entities)
          .filter((command) => devMode || businessOperator(command.operator))
          .map((command) => (
            <Button
              key={command.operator}
              type="button"
              variant="outline"
              size="xs"
              disabled={!quick}
              onClick={() => quick?.applyOperator(command)}
            >
              {selectionLabels[command.operator]}
            </Button>
          ))}
        {remove('批量删除')}
      </>
    );
  const entity = entities[0];
  if (!entity) return null;
  return (
    <>
      {entity.category === 'role' &&
        entity.kind === 'context' &&
        !graph
          .incoming(entity.id)
          .some((edge) => edge.kind === 'plays_role') && (
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={!quick}
            onClick={() => quick?.expandContextRole(entity.id)}
          >
            创建合约上下文
          </Button>
        )}
      {isEvidenceEntity(entity) && entity.kind !== 'contract' && (
        <ResponsibleRoleMenu graph={graph} evidence={entity} quick={quick} />
      )}
      {devMode &&
        onViewLedger &&
        (entity.attributes?.some((attr) => attr.derivedByRuleRef) ||
          (entity.category === 'participant' && entity.kind === 'thing')) && (
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={onViewLedger}
          >
            查看台账
          </Button>
        )}
      {remove('删除对象')}
    </>
  );
}

type IntentSuggestion = { label: string; prompt: string };
const roleification: IntentSuggestion = {
  label: '角色化并反转依赖',
  prompt:
    '请核对所选履约确认的核心合同与外部提供方，确认能力角色后用 roleify_and_invert_dependency 反转依赖。',
};
const multiSelectionIntents: Partial<
  Record<SelectionOperatorName, IntentSuggestion>
> = {
  link_proposal_to_rfp: {
    label: '澄清报价响应条款',
    prompt: '请核对所选报价回应这份询价的哪些条款。',
  },
  identify_subject_matter: {
    label: '澄清标的物属性',
    prompt: '请核对所选凭证涉及的标的物属性。',
  },
  bind_boundary_role: {
    label: '澄清边界职责',
    prompt: '请澄清所选凭证与边界角色间的职责。',
  },
};
const multiSelectionSuggestion: IntentSuggestion = {
  label: '检查关系一致性',
  prompt: '请核对所选对象之间的业务关系与约束，并指出需要澄清的地方。',
};
const entitySuggestion: IntentSuggestion = {
  label: '澄清对象职责',
  prompt: '请读取所选对象，与我核对它在业务中的职责和关联。',
};

function businessSuggestion(
  graph: DomainGraph,
  entity: EntityAST,
): IntentSuggestion | undefined {
  if (!isEvidenceEntity(entity)) return undefined;
  if (entity.kind === 'fulfillment_confirmation')
    return {
      label: '探索违约与变化点',
      prompt: '请核对这项履约的违约约定、跨合同协作与可替换的确认方式。',
    };
  if (
    entity.kind === 'other_evidence' &&
    evidenceStageOf(entity) === 'fulfillment' &&
    !graph
      .outgoing(entity.id)
      .some(
        (edge) =>
          edge.terminalRemedyKind ||
          graph.getEntity(edge.targetRef)?.kind === 'fulfillment_request',
      )
  )
    return {
      label: '拆分为履约对',
      prompt:
        '请确认这张凭证对应的业务请求和交付事实，再用 split_evidence_to_pair 形成履约对。',
    };
  return {
    label: '澄清权责与时限',
    prompt:
      '请先读取所选凭证，核对谁向谁主张什么、交付什么、何时算完成。本轮只提问，不修改模型。',
  };
}

function suggestionsFor(
  graph: DomainGraph,
  focus: InquiryFocus,
  devMode: boolean,
): readonly IntentSuggestion[] {
  if (focus.kind === 'relationship') {
    const edge = graph.getRelationship(focus.edgeId);
    if (!edge) return [];
    return devMode && relationshipCapabilities(graph, edge).canRoleify
      ? [roleification]
      : [
          {
            label: '澄清关系约束',
            prompt: '请根据所选关系的起止对象和业务约定，与我核对关系约束。',
          },
        ];
  }
  const entities = focus.nodeIds.flatMap((id) => graph.getEntity(id) ?? []);
  if (entities.length > 1) {
    const suggestions = selectionOperators(graph, entities).flatMap(
      ({ operator }) =>
        devMode || businessOperator(operator)
          ? (multiSelectionIntents[operator] ?? [])
          : [],
    );
    return suggestions.length ? suggestions : [multiSelectionSuggestion];
  }
  const entity = entities[0];
  if (!entity) return [];
  const business = businessSuggestion(graph, entity);
  const suggestions = business ? [business] : [];
  if (devMode && entity.attributes?.some((attr) => attr.derivedByRuleRef))
    suggestions.push({
      label: '抽离领域计算器',
      prompt:
        '请核对所选对象的派生字段、输入和计算规则。请将确认过的计算职责抽离为领域角色，记录输入、结果与推导规则。',
    });
  else if (devMode && entity.kind === 'fulfillment_confirmation')
    suggestions.push({
      label: '补齐关键数据来源',
      prompt: '请核对这张确认中的关键字段和可验证的数据来源。',
    });
  return suggestions.length ? suggestions : [entitySuggestion];
}

export function canvasFocusLabel(graph: DomainGraph, focus: AgentTurnFocus) {
  if (focus.kind === 'canvas') return '全局画布';
  if (focus.kind === 'what_if')
    return `异常推演 · ${graph.getEntity(focus.entityId)?.label ?? focus.entityId}`;
  if (focus.kind === 'relationship')
    return graph.getRelationship(focus.edgeId)?.label ?? focus.edgeId;
  return focus.nodeIds.length === 1
    ? (graph.getEntity(focus.nodeIds[0])?.label ?? focus.nodeIds[0])
    : `已选 ${focus.nodeIds.length} 个对象`;
}

const canvasFocus = { kind: 'canvas' } as const;

export function CanvasIntentBar({
  composer,
  onDispatchIntent,
  empty = false,
  threadOpen = false,
  hasMessages = false,
  onToggleThread,
  panelId,
  ...actions
}: SelectionActionsProps & {
  composer: CanvasComposerControls;
  onDispatchIntent?: (intent: CanvasAiIntent) => Promise<boolean>;
  empty?: boolean;
  threadOpen?: boolean;
  hasMessages?: boolean;
  onToggleThread?: () => void;
  panelId: string;
}) {
  const { selection, graph } = actions;
  const focus = focusOfSelection(selection);
  const label = canvasFocusLabel(graph, focus ?? canvasFocus);
  const focusChipLabel =
    focus && (focus.kind === 'relationship' || focus.nodeIds.length === 1)
      ? `已选 · ${label}`
      : label;
  const multiline = empty && !hasMessages;
  const suggestions =
    focus && onDispatchIntent
      ? suggestionsFor(graph, focus, actions.devMode).slice(0, 2)
      : [];
  return (
    <section
      aria-label={focus ? '选区意图' : '画布意图栏'}
      data-canvas-control=""
      data-evidence-capture-hide=""
      className={cn(
        'pointer-events-auto rounded-xl border border-border-strong bg-surface shadow-hud',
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
            从业务场景起草模型
          </h2>
          <KbdChord chord="⌘+Shift+K" />
        </div>
      ) : (
        <div className="mb-1.5 flex items-start gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            <Badge
              variant={focus ? 'info' : 'businessMode'}
              className="max-w-full"
              title={focusChipLabel}
            >
              <span className="truncate">{focusChipLabel}</span>
            </Badge>
            {focus && (
              <div
                role="group"
                aria-label="直接编辑"
                className="flex flex-wrap items-center gap-1"
              >
                <CanvasSelectionActions {...actions} />
              </div>
            )}
            {focus && suggestions.length > 0 && (
              <div
                role="group"
                aria-label="AI 意图"
                className="flex flex-wrap items-center gap-1"
              >
                {suggestions.map(({ label, prompt }) => (
                  <Button
                    key={label}
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={
                      composer.blocked ||
                      composer.busy ||
                      composer.aiConfigured === false
                    }
                    onClick={() => void onDispatchIntent?.({ focus, prompt })}
                  >
                    {label}
                  </Button>
                ))}
              </div>
            )}
          </div>
          {hasMessages && onToggleThread && (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className={threadOpen ? 'bg-muted' : 'bg-accent text-primary'}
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
      <CanvasPromptForm
        {...composer}
        multiline={multiline}
        blocked={composer.blocked || !onDispatchIntent}
        placeholder={
          multiline
            ? '输入业务流程、核心单据或角色，例如：采购订单分批收货与对账…'
            : focus
              ? focus.kind === 'entities' && focus.nodeIds.length > 1
                ? `围绕${label}继续提问…`
                : `围绕「${label}」提问或描述修改…`
              : '描述业务变化或提问，AI 将辅助建模…'
        }
        onSubmit={(prompt) =>
          onDispatchIntent?.({ focus: focus ?? canvasFocus, prompt }) ??
          Promise.resolve(false)
        }
        onStop={threadOpen ? undefined : composer.onStop}
      />
    </section>
  );
}
