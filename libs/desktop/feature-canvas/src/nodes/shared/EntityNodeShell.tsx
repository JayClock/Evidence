import type { ReactNode } from 'react';
import {
  Button,
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
} from '@evidence/desktop-ui-kit';
import { getNodeDescriptor } from '@evidence/canvas-interaction';
import { useCanvasInteraction } from '../../CanvasInteractionContext';
import { FlowSequenceBadge } from '../../FlowSequenceBadge';
import { useLiveChain } from '../../LiveChainContext';
import {
  entityKindLabel,
  flowNodeOpacity,
  FLOW_HIGHLIGHT_STYLES,
} from '../../colors';
import type { EntityNodeData } from '../../useReactFlowAdapter';
import type { NodeCapabilities, LeafPresentation } from '../registry';
import { EdgeHandles } from './EdgeHandles';
import { LiveChainBar } from './LiveChainBar';
import { NodeHeader } from './NodeHeader';
import { PartyBadge } from './NodeBadges';
import { NodeTelemetryStrip } from './NodeTelemetryStrip';
import { chainStatusStyle } from './chainStatusStyle';

export interface EntityNodeContent {
  badges?: ReactNode;
  responsibility?: ReactNode;
  partyBadge?: EntityNodeData['summary']['partyBadge'];
  children?: ReactNode;
}

export function EntityNodeShell({
  data,
  capabilities,
  presentation,
  content,
}: {
  data: EntityNodeData;
  capabilities: NodeCapabilities;
  presentation: LeafPresentation;
  content: (standard: boolean, hasFlow: boolean) => EntityNodeContent;
}) {
  const {
    viewMode,
    onSelectNode,
    onInspect,
    placeholders,
    onFoldContext,
    flowActive,
    activeFlowStep,
    onSelectFlowStep,
    onSelectFork,
    onPreviewFlowStep,
  } = useCanvasInteraction();
  const {
    node: { entity, box, nodeType },
    summary,
    selected,
    primarySelected,
    highlighted,
    dimmed,
    outOfScope,
    stepMuted,
    fallbackSteps,
  } = data;
  const descriptor = getNodeDescriptor(nodeType);
  const flowOverlay = capabilities.supportsFlowPreview
    ? data.flowOverlay
    : undefined;
  const flowDimmed = flowActive && dimmed;
  const token = presentation.token;
  const standard = viewMode === 'standard';
  const compact = descriptor.shape === 'pill';
  const pill = !standard && compact;
  const { badges, responsibility, partyBadge, children } = content(
    standard,
    !!flowOverlay,
  );
  const collapsed = placeholders?.get(entity.id);
  const fallbackStep = capabilities.supportsFlowPreview
    ? (fallbackSteps.find((step) => step.sequence === activeFlowStep) ??
      fallbackSteps[0])
    : undefined;
  const sequenceBadge = fallbackStep ? (
    <FlowSequenceBadge
      steps={fallbackSteps}
      color={FLOW_HIGHLIGHT_STYLES[fallbackStep.role]}
      collapsedContextIds={[
        ...new Set(
          fallbackSteps.flatMap((step) =>
            step.collapsedContextId ? [step.collapsedContextId] : [],
          ),
        ),
      ]}
    />
  ) : undefined;
  const sequences = flowOverlay?.sequences ?? [];
  const currentStep =
    activeFlowStep !== null && sequences.includes(activeFlowStep)
      ? activeFlowStep
      : sequences[0];
  const canPreview =
    capabilities.supportsFlowPreview && flowActive && !outOfScope;
  const previewStep = canPreview
    ? () => onPreviewFlowStep(currentStep ?? null)
    : undefined;
  const clearPreview = canPreview ? () => onPreviewFlowStep(null) : undefined;
  const decorationOpacity = flowDimmed
    ? FLOW_HIGHLIGHT_STYLES.dimOpacity
    : flowNodeOpacity(flowOverlay, stepMuted);
  const onSelect = (id: string, additive: boolean) => {
    if (currentStep !== undefined && !additive) {
      onSelectFlowStep(currentStep);
      if (!standard) return;
    }
    if (!capabilities.selectable) return;
    onSelectNode(id, additive);
    if (flowActive && capabilities.inspectable) onInspect?.();
  };
  const onDoubleClick =
    capabilities.inspectable &&
    ((!standard && currentStep !== undefined) ||
      (standard && !flowActive && onInspect))
      ? (id: string) => {
          if (currentStep !== undefined) onSelectFlowStep(currentStep);
          onSelectNode(id, false);
          onInspect?.();
        }
      : undefined;
  const interactiveRole = capabilities.selectable || !!flowOverlay;
  const interactive = !outOfScope && interactiveRole;
  const flowColor = flowOverlay?.sequences.length
    ? FLOW_HIGHLIGHT_STYLES[flowOverlay.role]
    : undefined;
  const participantRole = flowOverlay?.participantRole;
  const ringColor =
    participantRole === 'actor'
      ? FLOW_HIGHLIGHT_STYLES.actorRing
      : participantRole === 'recipient'
        ? FLOW_HIGHLIGHT_STYLES.recipientRing
        : undefined;
  const progress = flowOverlay?.progressState;
  const frozen = progress === 'blocked';
  // The flow already uses box-shadow, so draw its selection outside that stroke.
  const selectionClass = flowOverlay
    ? 'outline-2 outline-offset-2 outline-primary'
    : primarySelected
      ? 'ring-2 ring-primary ring-offset-1'
      : 'ring-2 ring-primary/65';
  const chain = useLiveChain();
  const step =
    capabilities.supportsLiveChain && !compact && !outOfScope
      ? chain.stepOf(entity.id)
      : undefined;
  const status =
    step &&
    chain.overlay?.nodes.get(entity.id)?.find(({ ref }) => ref === step.ref)
      ?.status;
  const borderColor = frozen
    ? FLOW_HIGHLIGHT_STYLES.frozenStroke
    : status
      ? chainStatusStyle[status][1]
      : standard
        ? 'var(--color-border-strong)'
        : token.borderMuted;
  const inspectHint = onDoubleClick ? '双击查看对象详情' : undefined;
  const activate = (event: {
    altKey: boolean;
    metaKey: boolean;
    ctrlKey: boolean;
  }) => {
    const additive = event.metaKey || event.ctrlKey;
    if (event.altKey && !additive && onDoubleClick) onDoubleClick(entity.id);
    else onSelect(entity.id, additive);
  };

  const card = (
    <div
      role={interactiveRole ? 'button' : 'group'}
      tabIndex={interactive ? 0 : -1}
      aria-disabled={outOfScope || undefined}
      aria-label={`${entity.label}（${entityKindLabel(entity)}）`}
      aria-keyshortcuts={inspectHint ? 'Alt+Enter' : undefined}
      aria-pressed={capabilities.selectable ? selected : undefined}
      title={standard && capabilities.inspectable ? entity.id : inspectHint}
      data-node-id={entity.id}
      data-node-type={nodeType}
      data-primary-selected={primarySelected || undefined}
      data-category={entity.category}
      data-flow-role={flowOverlay?.role}
      data-flow-progress={progress}
      data-chain-status={status}
      data-participant-role={participantRole}
      data-node-shape={descriptor.shape === 'pill' ? 'card' : descriptor.shape}
      data-pill={pill || undefined}
      className={[
        'relative col-start-1 row-span-full row-start-1 flex cursor-pointer flex-col border text-left transition-[background-color,border-color,border-radius,box-shadow,opacity] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none',
        standard
          ? 'shadow-card-engineering'
          : 'text-center shadow-card-business',
        pill ? 'justify-center' : '',
        selected ? selectionClass : '',
        highlighted && !selected ? 'ring-2 ring-ring' : '',
        dimmed ? 'opacity-20' : 'opacity-100',
      ].join(' ')}
      style={{
        opacity:
          outOfScope || flowDimmed
            ? FLOW_HIGHLIGHT_STYLES.dimOpacity
            : flowNodeOpacity(flowOverlay, stepMuted),
        boxShadow:
          flowColor && !frozen && progress !== 'upcoming'
            ? `0 0 0 2px ${flowColor}`
            : undefined,
        borderStyle:
          frozen || progress === 'upcoming' || status === 'locked'
            ? 'dashed'
            : undefined,
        pointerEvents: outOfScope ? 'none' : undefined,
        left: box.x,
        top: box.y,
        width: box.width,
        height: box.height,
        borderWidth: standard ? '1px 1px 1px 3px' : 1,
        borderTopColor: borderColor,
        borderRightColor: borderColor,
        borderBottomColor: borderColor,
        borderLeftColor: standard && !frozen ? token.stroke : borderColor,
        backgroundColor: standard ? 'var(--color-surface)' : token.businessFill,
        borderRadius: compact
          ? standard
            ? 10
            : box.height / 2
          : (presentation.radius ?? token.radius),
      }}
      onClick={(event) => interactive && activate(event)}
      onDoubleClick={(event) => {
        if (!interactive || !onDoubleClick || event.metaKey || event.ctrlKey)
          return;
        event.preventDefault();
        onDoubleClick(entity.id);
      }}
      onKeyDown={(event) => {
        if (!interactive) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          if (event.key === 'Enter') activate(event);
        }
      }}
      onKeyUp={(event) => {
        if (interactive && event.key === ' ') {
          event.preventDefault();
          activate(event);
        }
      }}
    >
      {ringColor && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[3px] rounded-[inherit] border-2"
          style={{
            borderColor: ringColor,
            borderStyle: participantRole === 'recipient' ? 'dashed' : 'solid',
          }}
        />
      )}
      {ringColor && (
        <span
          className="absolute -top-2 left-1 rounded-full px-1.5 text-[10px] font-semibold text-white"
          style={{ backgroundColor: ringColor }}
        >
          {participantRole === 'actor' ? '执行方' : '接收方'}
        </span>
      )}
      {flowOverlay &&
        (frozen ||
          flowOverlay.breached ||
          flowOverlay.isStart ||
          flowOverlay.isEnd ||
          flowOverlay.isForkPoint) && (
          <span
            className="absolute -top-2 right-1 z-1 flex gap-1 rounded-full border border-white px-1.5 text-[10px] font-semibold text-white"
            style={{
              backgroundColor: flowOverlay.breached
                ? FLOW_HIGHLIGHT_STYLES.breach
                : frozen
                  ? FLOW_HIGHLIGHT_STYLES.frozenStroke
                  : flowColor,
              scale: 'var(--flow-inverse-zoom, 1)',
              transformOrigin: 'right bottom',
            }}
          >
            {flowOverlay.breached && <span>触发违约</span>}
            {frozen && <span>已冻结</span>}
            {flowOverlay.isStart && <span>起</span>}
            {flowOverlay.isForkPoint && (
              <span>从第 {flowOverlay.forkSequence} 步转入</span>
            )}
            {flowOverlay.isEnd && <span>终</span>}
          </span>
        )}
      {responsibility}
      <NodeHeader
        label={entity.label}
        kindLabel={entityKindLabel(entity)}
        categoryLabel={token.label}
        diagramType={presentation.diagramType}
        standard={standard}
      />
      {!pill && (
        <div
          className={`flex min-h-0 flex-1 flex-col justify-center gap-0.5 overflow-hidden px-2 text-[9px] leading-tight ${standard ? '' : 'items-center'}`}
        >
          {standard && capabilities.inspectable && (
            <span className="truncate font-mono text-[10px] text-muted-foreground tabular-nums">
              {entity.name}
              {compact ? ` · ${summary.totalAttributes} 字段` : ''}
            </span>
          )}
          {!compact && children}
          {!compact && badges}
        </div>
      )}
      {!compact &&
        (step && status ? (
          <div className="h-6 shrink-0" />
        ) : standard && capabilities.inspectable ? (
          <NodeTelemetryStrip summary={summary} />
        ) : (
          <div
            data-node-business-strip=""
            className="flex h-6 shrink-0 items-center px-2 text-[9px]"
          >
            {!standard && partyBadge && <PartyBadge party={partyBadge} />}
          </div>
        ))}
    </div>
  );
  const node = (
    <div
      className="relative grid grid-cols-1 grid-rows-[minmax(0,1fr)_24px_1px]"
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
      {/* Shares the reserved bottom row without nesting its action inside the card button. */}
      {step && status && (
        <LiveChainBar chain={chain} step={step} status={status} />
      )}
      {sequenceBadge && (
        <div
          className="absolute -top-2 -left-2 z-2"
          style={{
            opacity: flowNodeOpacity(flowOverlay, stepMuted),
          }}
        >
          {sequenceBadge}
        </div>
      )}

      {!!collapsed?.length && !outOfScope && (
        <div
          className="nodrag nopan nowheel absolute inset-x-1 bottom-full mb-1 flex max-h-8 flex-wrap gap-1 overflow-auto"
          style={{ opacity: decorationOpacity }}
        >
          {collapsed.map(({ contextId, label, requestCount }) => (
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
      {!!flowOverlay?.forks?.length && onSelectFork && !outOfScope && (
        <div className="nodrag nopan absolute top-full left-0 z-2 mt-1 flex max-w-full flex-col items-start gap-0.5">
          {flowOverlay.forks.map((fork) => (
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
  if (outOfScope || !capabilities.inspectable) return node;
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
        </ContextMenuGroup>
      </ContextMenuContent>
    </ContextMenu>
  );
}
