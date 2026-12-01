import {
  Button,
  Badge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from '@evidence-poc/desktop-ui-kit';
import { focusOfSelection } from '@evidence-poc/desktop-contracts/agentIpc';
import {
  nextCardinality,
  type CanvasAiIntent,
  type CanvasQuickMutatorActions,
} from '@evidence-poc/desktop-contracts/canvas';
import {
  relationshipCapabilities,
  selectionOperators,
  responsibleRoleOptions,
  type DomainGraph,
  type ModelSelection,
} from '@evidence-poc/evidence-model-core';
import {
  evidenceStageOf,
  isDomainComponent,
  isEvidenceEntity,
  type EvidenceEntityAST,
} from '@evidence-poc/evidence-schema';
import {
  EvidenceInquiryPopover,
  type CanvasInquiry,
} from './EvidenceInquiryPopover';

export interface SelectionActionsProps {
  graph: DomainGraph;
  selection: ModelSelection;
  onQuickMutate?: CanvasQuickMutatorActions;
  onDispatchIntent?: (intent: CanvasAiIntent) => void;
  onViewLedger?: () => void;
}

export function ResponsibleRoleMenu({
  graph,
  evidence,
  quick,
  badge,
  open,
  onOpenChange,
}: {
  graph: DomainGraph;
  evidence: EvidenceEntityAST;
  quick?: CanvasQuickMutatorActions;
  badge?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const roles = responsibleRoleOptions(graph, evidence);
  const label =
    evidence.responsibleRoleRef &&
    graph.getEntity(evidence.responsibleRoleRef)?.label;
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          size="xs"
          variant="outline"
          disabled={!quick || (!roles.length && !evidence.responsibleRoleRef)}
          aria-label={`切换责任角色：${evidence.label}`}
          data-responsible-role={evidence.responsibleRoleRef}
          className={
            badge
              ? 'nodrag nopan absolute -top-2 right-1 z-1 max-w-[65%] truncate'
              : undefined
          }
        >
          {badge ? (label ?? '+ 责任角色') : '切换责任角色'}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label="选择责任角色">
        <DropdownMenuRadioGroup
          value={evidence.responsibleRoleRef ?? ''}
          onValueChange={(id) =>
            quick?.rebindResponsibleRole(evidence.id, id || undefined)
          }
        >
          {roles.map((role) => (
            <DropdownMenuRadioItem key={role.id} value={role.id}>
              {role.label}
            </DropdownMenuRadioItem>
          ))}
          <DropdownMenuRadioItem value="">未绑定</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const roleifyPrompt =
  '请核对所选履约确认的核心合同与外部提供方，确认能力角色后用 roleify_and_invert_dependency 反转依赖。';
export const roleifyIntent = (edgeId: string): CanvasAiIntent => ({
  focus: { kind: 'relationship', edgeId },
  prompt: roleifyPrompt,
});

export function CanvasSelectionActions({
  graph,
  selection,
  onQuickMutate: quick,
  onDispatchIntent,
  onViewLedger,
}: SelectionActionsProps) {
  const focus = focusOfSelection(selection);
  if (!focus) return null;
  const ask = (label: string, prompt?: string) => (
    <Button
      type="button"
      variant="outline"
      size="xs"
      disabled={!onDispatchIntent}
      onClick={() => onDispatchIntent?.({ focus, prompt })}
    >
      {label}
    </Button>
  );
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
  if (focus.kind === 'relationship') {
    const edge = graph.getRelationship(focus.edgeId);
    if (!edge) return null;
    const caps = relationshipCapabilities(graph, edge);
    return (
      <>
        {caps.canRoleify && ask('角色化并反转依赖', roleifyPrompt)}
        {caps.canSetCardinality && (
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
        {!caps.canRoleify &&
          ask(
            '澄清关系约束',
            '请根据所选关系的两端、基数和业务流，与我核对关系约束。',
          )}
        {remove('删除关系')}
      </>
    );
  }
  const entities = focus.nodeIds.flatMap((id) => graph.getEntity(id) ?? []);
  if (entities.length > 1) {
    const candidates = selectionOperators(graph, entities);
    if (!candidates.length)
      return (
        <>
          {ask('围绕所选对象提问…')}
          {remove('批量删除')}
        </>
      );
    return (
      <>
        {candidates.map((op) => {
          if (op.name === 'roleify_and_invert_dependency')
            return (
              <Button
                key={op.name}
                type="button"
                variant="outline"
                size="xs"
                disabled={!onDispatchIntent}
                onClick={() =>
                  onDispatchIntent?.({ focus, prompt: roleifyPrompt })
                }
              >
                角色化并反转依赖
              </Button>
            );
          const label = {
            link_proposal_to_rfp: '关联报价与询价',
            identify_subject_matter: '绑定为标的物',
            bind_boundary_role: '绑定边界角色',
            link_cross_context_evidence: '建立跨合同直连',
          }[op.name];
          return (
            <Button
              key={op.name}
              type="button"
              variant="outline"
              size="xs"
              disabled={!quick}
              onClick={() => quick?.applyOperator(op)}
            >
              {label}
            </Button>
          );
        })}
        {candidates[0].name === 'link_proposal_to_rfp' &&
          ask('澄清报价响应条款', '请核对所选报价回应这份询价的哪些条款。')}
        {candidates[0].name === 'identify_subject_matter' &&
          ask('澄清标的物属性', '请核对所选凭证涉及的标的物属性。')}
        {candidates[0].name === 'bind_boundary_role' &&
          ask('澄清边界职责', '请澄清所选凭证与边界角色间的职责。')}
        {candidates.length === 1 &&
          candidates[0].name === 'roleify_and_invert_dependency' &&
          ask('澄清跨合同协作', '请核对所选两张确认的已有引用与协作约定。')}
      </>
    );
  }
  const entity = entities[0];
  if (!entity) return null;
  if (
    entity.category === 'role' &&
    entity.kind === 'context' &&
    !graph.incoming(entity.id).some((edge) => edge.kind === 'plays_role')
  )
    return (
      <>
        <Button
          type="button"
          variant="outline"
          size="xs"
          disabled={!quick}
          onClick={() => quick?.expandContextRole(entity.id)}
        >
          创建合约上下文
        </Button>
        {ask('访谈展开外部合约', '请与我核对这个上下文角色对应的外部合约。')}
        {remove('删除对象')}
      </>
    );
  if (entity.kind === 'fulfillment_confirmation' && isEvidenceEntity(entity))
    return (
      <>
        {ask(
          '探索违约与变化点',
          '请核对这项履约的违约约定、跨合同协作与可替换的确认方式。',
        )}
        {ask(
          '补齐关键数据来源',
          '请核对这张确认中的关键字段和可验证的数据来源。',
        )}
        <ResponsibleRoleMenu graph={graph} evidence={entity} quick={quick} />
      </>
    );
  if (
    isDomainComponent(entity) ||
    entity.attributes?.some((attr) => attr.derivedByRuleRef) ||
    (entity.category === 'participant' && entity.kind === 'thing')
  )
    return (
      <>
        {ask(
          '抽离领域计算器',
          '请核对所选对象上的领域计算，可用 isolate_domain_calculator 抽出已确认的计算。',
        )}
        {ask('澄清派生规则', '请核对所选对象的派生字段、输入和计算规则。')}
        <Button
          type="button"
          variant="outline"
          size="xs"
          disabled={!onViewLedger}
          onClick={onViewLedger}
        >
          查看台账
        </Button>
      </>
    );
  const canSplit =
    isEvidenceEntity(entity) &&
    entity.kind === 'other_evidence' &&
    evidenceStageOf(entity) === 'fulfillment' &&
    !graph
      .outgoing(entity.id)
      .some(
        (edge) =>
          edge.terminalRemedyKind ||
          graph.getEntity(edge.targetRef)?.kind === 'fulfillment_request',
      );
  return (
    <>
      {canSplit &&
        ask(
          '拆分为履约对',
          '请确认这张凭证对应的业务请求和交付事实，再用 split_evidence_to_pair 形成履约对。',
        )}
      {isEvidenceEntity(entity)
        ? ask(
            '澄清权责与时限',
            '请先读取所选凭证，核对谁向谁主张什么、交付什么、何时算完成。本轮只提问，不修改模型。',
          )
        : ask('澄清对象职责', '请核对所选对象的业务职责与现有关系。')}
      {remove('删除对象')}
    </>
  );
}

export function CanvasIntentBar({
  inquiry,
  ...actions
}: SelectionActionsProps & { inquiry?: CanvasInquiry }) {
  const { selection, graph, onDispatchIntent } = actions;
  const focus = focusOfSelection(selection);
  if (!focus) return null;
  const entity =
    focus.kind === 'entities' && focus.nodeIds.length === 1
      ? graph.getEntity(focus.nodeIds[0])
      : undefined;
  const badge =
    focus.kind === 'relationship'
      ? '已选 1 条关系'
      : entity?.category === 'evidence'
        ? '已选 1 张凭证'
        : `已选 ${focus.nodeIds.length} 个对象`;
  const title =
    entity?.label ??
    (focus.kind === 'relationship'
      ? graph.getRelationship(focus.edgeId)?.label
      : undefined) ??
    badge;
  return (
    <section
      aria-label="选区意图"
      data-canvas-control=""
      data-evidence-capture-hide=""
      className="absolute inset-x-2 bottom-3 z-30 mx-auto flex w-fit max-w-[calc(100%-1rem)] flex-wrap items-center justify-center gap-1 rounded-lg border border-border bg-surface p-1.5 shadow-sm"
    >
      <Badge variant="outline">{badge}</Badge>
      <CanvasSelectionActions {...actions} />
      {inquiry && (
        <EvidenceInquiryPopover
          label={title}
          inquiry={inquiry}
          onOpen={onDispatchIntent && (() => onDispatchIntent({ focus }))}
        />
      )}
    </section>
  );
}
