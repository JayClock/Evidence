import {
  Button,
  Badge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@evidence-poc/desktop-ui-kit';
import {
  focusOfSelection,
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
import { ResponsibleRoleMenu } from './ResponsibleRoleMenu';

export interface SelectionActionsProps {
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
  devMode,
  graph,
  selection,
  onQuickMutate: quick,
  onViewLedger,
}: SelectionActionsProps) {
  const remove = (label: string) => (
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
  if (entities.length > 1)
    return selectionOperators(graph, entities).flatMap(({ operator }) =>
      devMode || businessOperator(operator)
        ? (multiSelectionIntents[operator] ?? [])
        : [],
    );
  const entity = entities[0];
  if (!entity) return [];
  const business = businessSuggestion(graph, entity);
  const suggestions = business ? [business] : [];
  if (!devMode) return suggestions;
  if (entity.kind === 'fulfillment_confirmation')
    suggestions.push({
      label: '补齐关键数据来源',
      prompt: '请核对这张确认中的关键字段和可验证的数据来源。',
    });
  if (entity.attributes?.some((attr) => attr.derivedByRuleRef))
    suggestions.push({
      label: '抽离领域计算器',
      prompt:
        '请核对所选对象的派生字段、输入和计算规则。请将确认过的计算职责抽离为领域角色，记录输入、结果与推导规则。',
    });
  return suggestions;
}

export function canvasSelectionLabel(graph: DomainGraph, focus: InquiryFocus) {
  if (focus.kind === 'relationship')
    return graph.getRelationship(focus.edgeId)?.label ?? focus.edgeId;
  return (
    (focus.nodeIds.length === 1
      ? graph.getEntity(focus.nodeIds[0])?.label
      : undefined) ?? `已选 ${focus.nodeIds.length} 个对象`
  );
}

export function CanvasIntentBar({
  onDispatchIntent,
  onCloseAi,
  panelId,
  aiOpen = false,
  ...actions
}: SelectionActionsProps & {
  onDispatchIntent?: (intent: CanvasAiIntent) => void;
  onCloseAi?: () => void;
  panelId: string;
  aiOpen?: boolean;
}) {
  const { selection, graph } = actions;
  const focus = focusOfSelection(selection);
  if (!focus) return null;
  const badge =
    focus.kind === 'relationship'
      ? '已选 1 条关系'
      : focus.nodeIds.length === 1 &&
          isEvidenceEntity(graph.getEntity(focus.nodeIds[0]))
        ? '已选 1 张凭证'
        : `已选 ${focus.nodeIds.length} 个对象`;
  return (
    <section
      aria-label="选区意图"
      data-canvas-control=""
      data-evidence-capture-hide=""
      className="absolute inset-x-2 bottom-3 z-30 mx-auto flex w-fit max-w-[calc(100%-1rem)] flex-wrap items-center justify-center gap-1.5 rounded-lg border border-border bg-surface p-1.5 shadow-sm"
    >
      <Badge variant="outline">{badge}</Badge>
      <div
        role="group"
        aria-label="直接编辑"
        className="flex flex-wrap items-center gap-1"
      >
        <CanvasSelectionActions {...actions} />
      </div>
      {(onDispatchIntent || aiOpen) && (
        <div
          role="group"
          aria-label="AI 意图"
          className="flex flex-wrap items-center gap-1 border-s border-border ps-1.5"
        >
          <Button
            type="button"
            variant="outline"
            size="xs"
            data-canvas-ai-trigger=""
            aria-label={`问 AI… ${canvasSelectionLabel(graph, focus)}`}
            aria-haspopup="dialog"
            aria-expanded={aiOpen}
            aria-controls={aiOpen ? panelId : undefined}
            aria-keyshortcuts="/"
            className="min-w-20 justify-between bg-background text-muted-foreground"
            onClick={aiOpen ? onCloseAi : () => onDispatchIntent?.({ focus })}
          >
            问 AI…{' '}
            <kbd aria-hidden="true" className="rounded bg-muted px-0.5">
              /
            </kbd>
          </Button>
          {onDispatchIntent &&
            suggestionsFor(graph, focus, actions.devMode).map(
              ({ label, prompt }) => (
                <Button
                  key={label}
                  type="button"
                  variant="ghost"
                  size="xs"
                  data-canvas-ai-trigger=""
                  className="bg-primary/5 text-primary hover:bg-primary/10"
                  onClick={() => onDispatchIntent({ focus, prompt })}
                >
                  {label}
                </Button>
              ),
            )}
        </div>
      )}
    </section>
  );
}
