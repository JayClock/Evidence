import { useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import {
  Button,
  Badge,
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
} from '@evidence-poc/desktop-ui-kit';

import { useCanvasInteraction } from './CanvasInteractionContext';
import { useArchitectureOverlay } from './ArchitectureOverlayContext';
import { ARCHITECTURE_SERVICES, EVOLUTION_TIERS } from './architectureStyles';
import { NodeCard } from './NodeCard';
import { ResponsibleRoleMenu } from './ResponsibleRoleMenu';
import { FlowSequenceBadge } from './FlowSequenceBadge';
import { flowNodeOpacity, FLOW_HIGHLIGHT_STYLES } from './colors';
import type { ContextFlowNode, EntityFlowNode } from './useReactFlowAdapter';

const EdgeHandles = () => (
  <>
    <Handle
      id="source"
      type="source"
      position={Position.Right}
      isConnectable={false}
      className="pointer-events-none opacity-0"
    />
    <Handle
      id="target"
      type="target"
      position={Position.Left}
      isConnectable={false}
      className="pointer-events-none opacity-0"
    />
  </>
);

export const EntityNode = ({ data }: NodeProps<EntityFlowNode>) => {
  const {
    viewMode,
    graph,
    onSelectNode,
    onQuickMutate,
    onDispatchIntent,
    onInspect,
    placeholders,
    unboundContextRoles,

    onFoldContext,
    flowActive,
    activeFlowStep,
    onSelectFlowStep,
    onSelectFork,
    onPreviewFlowStep,
  } = useCanvasInteraction();
  const { entity, box } = data.node;
  const collapsed = placeholders?.get(entity.id);
  const overlay = data.flowOverlay;
  const fallbackSteps = data.fallbackSteps;
  const fallbackStep =
    fallbackSteps.find((step) => step.sequence === activeFlowStep) ??
    fallbackSteps[0];
  const decorationOpacity =
    flowActive && data.dimmed
      ? FLOW_HIGHLIGHT_STYLES.dimOpacity
      : flowNodeOpacity(overlay, data.stepMuted);
  const sequences = overlay?.sequences ?? [];
  const currentStep =
    activeFlowStep !== null && sequences.includes(activeFlowStep)
      ? activeFlowStep
      : sequences[0];
  const canPreview = flowActive && !data.outOfScope;
  const previewStep = canPreview
    ? () => onPreviewFlowStep(currentStep ?? null)
    : undefined;
  const clearPreview = canPreview ? () => onPreviewFlowStep(null) : undefined;
  const [roleOpen, setRoleOpen] = useState(false);
  const quick = flowActive || data.outOfScope ? undefined : onQuickMutate;
  const responsible =
    entity.category === 'evidence' && entity.kind !== 'contract'
      ? entity
      : undefined;
  const roleControl =
    quick &&
    responsible &&
    (data.selected || responsible.responsibleRoleRef || roleOpen) ? (
      <ResponsibleRoleMenu
        graph={graph}
        evidence={responsible}
        quick={quick}
        badge
        open={roleOpen}
        onOpenChange={setRoleOpen}
      />
    ) : undefined;
  const card = (
    <NodeCard
      node={data.node}
      viewMode={viewMode}
      summary={data.summary}
      selected={data.selected}
      highlighted={data.highlighted}
      dimmed={data.dimmed}
      flowDimmed={flowActive && data.dimmed}
      flowOverlay={overlay}
      stepMuted={data.stepMuted}
      sequenceBadge={
        fallbackStep ? (
          <FlowSequenceBadge
            steps={fallbackSteps}
            color={FLOW_HIGHLIGHT_STYLES[fallbackStep.role]}
            collapsedContextIds={[
              ...new Set(
                fallbackSteps.flatMap((s) =>
                  s.collapsedContextId ? [s.collapsedContextId] : [],
                ),
              ),
            ]}
          />
        ) : undefined
      }
      outOfScope={data.outOfScope}
      primarySelected={data.primarySelected}
      roleControl={roleControl}
      virtual={entity.id.startsWith('__collapsed_ctx:')}
      onSelect={(id, additive) => {
        if (currentStep !== undefined) onSelectFlowStep(currentStep);
        if (!id.startsWith('__collapsed_ctx:')) onSelectNode(id, additive);
      }}
    />
  );

  const node = (
    <div
      className="relative"
      data-straddles-boundary={data.node.straddlesBoundary || undefined}
      style={{ width: box.width, height: box.height }}
      onMouseEnter={previewStep}
      onMouseLeave={clearPreview}
      onFocus={(event) => {
        if (
          !(event.target instanceof Element && event.target.closest('button'))
        )
          previewStep?.();
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          clearPreview?.();
      }}
    >
      {card}
      {!!collapsed?.length && !data.outOfScope && (
        <div
          className="nodrag nopan nowheel absolute inset-x-1 bottom-full mb-1 flex max-h-8 flex-wrap gap-1 overflow-auto"
          style={{ opacity: decorationOpacity }}
        >
          {collapsed?.map(({ contextId, label, requestCount }) => (
            <Button
              key={contextId}
              type="button"
              size="xs"
              variant="outline"
              className="max-w-full shrink-0"
              data-context-toggle={contextId}
              aria-label={`展开上下文：${label}，${requestCount} 项履约`}
              aria-expanded={false}
              onClick={(event) => {
                event.stopPropagation();
                onFoldContext?.(contextId, false);
              }}
            >
              <span className="truncate">
                {requestCount} 项履约 · 展开
                {collapsed.length > 1 ? label : '上下文'}
              </span>
            </Button>
          ))}
        </div>
      )}
      {!!overlay?.forks?.length && onSelectFork && !data.outOfScope && (
        <div className="nodrag nopan absolute top-full left-0 z-2 mt-1 flex max-w-full flex-col items-start gap-0.5">
          {overlay.forks.map((fork) => (
            <Button
              key={fork.flowId}
              type="button"
              variant="outline"
              size="xs"
              className="max-w-full"
              title={fork.reason ?? fork.title}
              onClick={() => onSelectFork(fork)}
            >
              <span className="truncate">分支 · {fork.title}</span>
            </Button>
          ))}
        </div>
      )}
      <EdgeHandles />
    </div>
  );
  if (data.outOfScope || entity.id.startsWith('__collapsed_ctx:')) return node;
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{node}</ContextMenuTrigger>
      <ContextMenuContent
        aria-label={`${entity.label}的操作`}
        data-evidence-capture-hide=""
      >
        <ContextMenuGroup>
          <ContextMenuItem
            onSelect={() => {
              onSelectNode(entity.id, false);
              onInspect?.();
            }}
          >
            查看对象详情
          </ContextMenuItem>
          {!flowActive && (
            <ContextMenuItem
              disabled={!onDispatchIntent}
              onSelect={() =>
                onDispatchIntent?.({
                  focus: { kind: 'entities', nodeIds: [entity.id] },
                })
              }
            >
              围绕此对象问 AI
            </ContextMenuItem>
          )}
          {unboundContextRoles?.has(entity.id) && (
            <ContextMenuItem
              disabled={!quick}
              onSelect={() => quick?.expandContextRole(entity.id)}
            >
              创建合约上下文
            </ContextMenuItem>
          )}
          {responsible && (
            <ContextMenuItem
              disabled={!quick}
              onSelect={() => {
                onSelectNode(entity.id, false);
                setRoleOpen(true);
              }}
            >
              切换责任角色
            </ContextMenuItem>
          )}
        </ContextMenuGroup>
        <ContextMenuGroup className="mt-1 border-t border-border pt-1">
          <ContextMenuItem
            disabled={!quick}
            onSelect={() =>
              quick?.deleteSelection({
                kind: 'entities',
                primaryId: entity.id,
                nodeIds: [entity.id],
                attributeName: null,
              })
            }
          >
            删除对象
          </ContextMenuItem>
        </ContextMenuGroup>
      </ContextMenuContent>
    </ContextMenu>
  );
};

/**
 * A Context boundary: the paper the notes are pinned to.
 *
 * The React Flow wrapper treats clicks on the paper like clicks on the pane.
 */
export const ContextGroupNode = ({ data }: NodeProps<ContextFlowNode>) => {
  const { focusedContractId, onFoldContext, flowActive, viewMode } =
    useCanvasInteraction();
  const { elasticity, evolution } = useArchitectureOverlay();
  const service = elasticity?.contexts.get(data.contextId);
  const stability = evolution?.contexts.get(data.contextId);
  const serviceStyle = service && ARCHITECTURE_SERVICES[service.serviceKind];
  const tierStyle = stability && EVOLUTION_TIERS[stability.tier];
  const architecture = serviceStyle ?? tierStyle;
  const prefixes = service?.routePrefixes ?? [];
  const removals = data.removals;
  const foldLabel =
    viewMode === 'simplified' ? '收起为合约角色' : '合约上下文角色化';
  return (
    <div
      role="group"
      aria-label={data.label}
      data-context-id={data.contextId}
      data-service-kind={service?.serviceKind}
      data-evolution-tier={stability?.tier}
      className={[
        'h-full w-full rounded-lg border border-dashed transition-opacity duration-150',
        data.dimmed ? 'opacity-30' : 'opacity-100',
      ].join(' ')}
      style={{
        opacity:
          data.outOfScope || (flowActive && data.dimmed)
            ? FLOW_HIGHLIGHT_STYLES.dimOpacity
            : undefined,
        pointerEvents: 'none',
        backgroundColor: architecture
          ? `color-mix(in srgb, ${architecture.fill} 65%, var(--color-surface))`
          : data.kind === 'domain'
            ? 'color-mix(in srgb, var(--color-domain-participant-subtle) 55%, transparent)'
            : 'color-mix(in srgb, var(--color-surface) 85%, transparent)',
        borderColor:
          architecture?.stroke ??
          (data.kind === 'domain'
            ? 'var(--color-domain-participant-border)'
            : 'var(--color-secondary-foreground)'),
        borderStyle: serviceStyle?.borderStyle,
      }}
    >
      <div className="absolute inset-x-4 top-2 flex flex-col gap-0.5 text-[11px] font-medium tracking-wide text-secondary-foreground">
        <div className="flex items-center gap-2">
          <span className="truncate" title={data.label}>
            {data.label}
          </span>
          {data.kind === 'contract' &&
            !data.outOfScope &&
            data.contextId !== focusedContractId &&
            onFoldContext && (
              <Button
                type="button"
                size="xs"
                variant="outline"
                className="nodrag nopan pointer-events-auto"
                data-context-toggle={data.contextId}
                aria-expanded={true}
                aria-label={`${foldLabel}：${data.label}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onFoldContext(data.contextId, true);
                }}
              >
                {foldLabel}
              </Button>
            )}
          {architecture && (
            <Badge
              className="ml-auto"
              variant={architecture.variant}
              title={service?.summary}
            >
              {serviceStyle?.label ?? stability?.label}
            </Badge>
          )}
          {removals && (
            <Badge
              variant="outline"
              className="border-destructive-border bg-destructive-subtle text-destructive"
            >
              已删除{' '}
              {[
                removals.nodes ? `${removals.nodes} 个对象` : '',
                removals.edges ? `${removals.edges} 条关系` : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </Badge>
          )}
        </div>
        {prefixes.length > 0 && (
          <div
            className="flex min-w-0 justify-end gap-1 overflow-hidden"
            title={prefixes.join(' · ')}
          >
            {prefixes.map((prefix) => (
              <Badge
                key={prefix}
                variant="outline"
                className="min-w-0 shrink font-mono"
              >
                <span className="truncate">{prefix}</span>
              </Badge>
            ))}
          </div>
        )}
      </div>
      <EdgeHandles />
    </div>
  );
};
