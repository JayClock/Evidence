import { Building2, FileText, UserRound } from 'lucide-react';
import { useId, useRef, useState, type ReactNode } from 'react';
import { canonicalStepRef } from '@evidence/schema';
import {
  Button,
  cn,
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSub,
  ContextMenuSubTrigger,
  ContextMenuSubContent,
  Popover,
  PopoverAnchor,
  PopoverContent,
} from '@evidence/desktop-ui-kit';
import { getNodeDescriptor } from '@evidence/canvas-interaction';
import { useCanvasInteraction } from '../../CanvasInteractionContext';
import { FlowSequenceBadge } from '../../FlowSequenceBadge';
import { useCanvasChainPresentation } from '../../CanvasChainPresentation';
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
    reading,
    routeLabels,
    onSelectNode,
    onViewConcept,
    placeholders,
    onFoldContext,
    flowActive,
    explicitStoryNavigation,
    selectStoryOnActivate,
    activeFlowStep,
    onSelectFlowStep,
    onSelectFork,
    onPreviewFlowStep,
    activeFlowId,
    entityToStories,
    providersBySlot,
    onNavigateStory,
  } = useCanvasInteraction();
  const [jumpOpen, setJumpOpen] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const {
    node: { entity, box, nodeType },
    summary,
    selected,
    primarySelected,
    highlighted,
    dimmed,
    outOfScope,
    stepMuted,
    storyStep,
    storySummary,
    onEvidencePath,
    fallbackSteps,
  } = data;
  const displayLabel = data.storyName ?? entity.label;
  const descriptor = getNodeDescriptor(nodeType);
  const flowOverlay = capabilities.supportsFlowPreview
    ? data.flowOverlay
    : undefined;
  const flowDimmed = flowActive && dimmed;
  const token = presentation.token;
  const readingReceipt = reading?.receiptId === entity.id;
  const summaryId = useId();
  const showStorySummary =
    !!storySummary?.length &&
    (reading ? readingReceipt : viewMode !== 'standard');
  const routeLabel =
    readingReceipt && reading?.routeLabel
      ? reading.routeLabel
      : routeLabels?.get(entity.id);
  const ReadingIcon = readingReceipt
    ? FileText
    : entity.category === 'participant'
      ? Building2
      : UserRound;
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
  const sequenceBadge =
    fallbackStep && !outOfScope && (!reading || fallbackSteps.length > 1) ? (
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
  const storyRefs =
    flowActive && !outOfScope && onNavigateStory
      ? (entityToStories?.get(entity.id) ?? []).filter(
          ({ flowId }) => flowId !== activeFlowId,
        )
      : [];
  const storyCount = new Set(storyRefs.map(({ flowId }) => flowId)).size;
  const providers =
    entity.category === 'role' && entity.kind === 'evidence'
      ? [
          ...new Map(
            (entityToStories?.get(entity.id) ?? [])
              .filter(
                ({ flowId, sequence }) =>
                  flowId === activeFlowId && sequences.includes(sequence),
              )
              .flatMap(
                ({ flowId, stepId }) =>
                  providersBySlot?.get(canonicalStepRef(flowId, stepId)) ?? [],
              )
              .map((ref) => [ref.flowId, ref]),
          ).values(),
        ]
      : [];
  const canJump = !explicitStoryNavigation && !flowOverlay && storyCount > 0;
  const canPreview =
    capabilities.supportsFlowPreview && flowActive && !outOfScope;
  const previewStep = canPreview
    ? () => onPreviewFlowStep(currentStep ?? null)
    : undefined;
  const clearPreview = canPreview ? () => onPreviewFlowStep(null) : undefined;
  const progress = flowOverlay?.progressState;
  const frozen = progress === 'blocked';
  const flowOpacity =
    (onEvidencePath || (explicitStoryNavigation && selected)) && !frozen
      ? 1
      : onEvidencePath === false && stepMuted && !frozen
        ? FLOW_HIGHLIGHT_STYLES.flowStepDimOpacity
        : flowNodeOpacity(flowOverlay, stepMuted);
  const decorationOpacity = flowDimmed
    ? FLOW_HIGHLIGHT_STYLES.dimOpacity
    : flowOpacity;
  const onSelect = (id: string, additive: boolean) => {
    if (
      (selectStoryOnActivate || readingReceipt) &&
      storyStep !== undefined &&
      !additive
    ) {
      onSelectFlowStep(storyStep);
      if (!reading && capabilities.selectable) onSelectNode(id, false);
      return;
    }
    if (!explicitStoryNavigation && currentStep !== undefined && !additive) {
      onSelectFlowStep(currentStep);
      if (
        fallbackSteps.some(
          ({ sequence, inherited }) => sequence === currentStep && inherited,
        )
      )
        return;
      if (capabilities.selectable) onSelectNode(id, false);
      return;
    }
    if (canJump && !additive) {
      setJumpOpen(true);
      return;
    }
    if (!capabilities.selectable) return;
    onSelectNode(id, additive);
  };
  const interactiveRole = capabilities.selectable || !!flowOverlay || canJump;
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
  // The flow already uses box-shadow, so draw its selection outside that stroke.
  const selectionClass = flowOverlay
    ? 'outline-2 outline-offset-2 outline-primary'
    : primarySelected
      ? 'ring-2 ring-primary ring-offset-1'
      : 'ring-2 ring-primary/65';
  const chain = useCanvasChainPresentation();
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
      : readingReceipt
        ? token.stroke
        : reading
          ? `color-mix(in srgb, ${token.stroke} 68%, transparent)`
          : standard
            ? 'var(--color-border-strong)'
            : token.borderMuted;
  const activate = (event: { metaKey: boolean; ctrlKey: boolean }) => {
    const additive = event.metaKey || event.ctrlKey;
    onSelect(entity.id, additive);
  };

  const receiptSummary = showStorySummary && (
    <div
      id={summaryId}
      data-node-story-summary=""
      className={cn(
        'min-w-0 self-stretch text-foreground tabular-nums',
        reading && 'mt-2 border-t border-dashed pt-2 text-[13px]',
      )}
      style={reading ? { borderColor: token.borderMuted } : undefined}
    >
      {storySummary?.map(({ name, label, value }, index) => (
        <p
          key={name}
          className={cn(
            'flex justify-center',
            index === 0 && 'font-semibold',
            !reading && 'text-[11px]',
          )}
          title={`${label || name}：${value}`}
        >
          <span className="min-w-0 truncate">{label || name}：</span>
          <span className="max-w-[72%] shrink-0 truncate">{value}</span>
        </p>
      ))}
    </div>
  );

  const card = (
    <div
      ref={cardRef}
      role={interactiveRole ? 'button' : 'group'}
      tabIndex={interactive ? 0 : -1}
      aria-disabled={outOfScope || undefined}
      aria-label={`${displayLabel}（${entityKindLabel(entity)}）${canJump ? `，${storyCount} 个关联故事或旅程` : ''}`}
      aria-current={
        storyStep !== undefined && storyStep === activeFlowStep
          ? 'step'
          : undefined
      }
      aria-describedby={showStorySummary ? summaryId : undefined}
      aria-expanded={canJump ? jumpOpen : undefined}
      aria-pressed={capabilities.selectable ? selected : undefined}
      title={standard && capabilities.inspectable ? entity.id : undefined}
      data-node-id={entity.id}
      data-node-type={nodeType}
      data-primary-selected={primarySelected || undefined}
      data-category={entity.category}
      data-flow-role={flowOverlay?.role}
      data-flow-progress={progress}
      data-evidence-path={onEvidencePath || undefined}
      data-chain-status={status}
      data-participant-role={participantRole}
      data-node-shape={descriptor.shape === 'pill' ? 'card' : descriptor.shape}
      data-pill={(pill && !reading) || undefined}
      className={[
        'relative col-start-1 row-span-full row-start-1 flex cursor-pointer flex-col border text-left transition-[background-color,border-color,box-shadow,opacity] duration-(--duration-state) ease-(--ease-state) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none',
        reading
          ? 'text-center'
          : standard
            ? 'shadow-card-engineering'
            : 'text-center shadow-card-business',
        pill || reading ? 'justify-center' : '',
        reading && 'hover:outline hover:outline-primary',
        selected ? selectionClass : '',
        highlighted && !selected && !reading ? 'ring-2 ring-ring' : '',
        dimmed && !reading ? 'opacity-20' : 'opacity-100',
      ].join(' ')}
      style={{
        opacity: reading
          ? 1
          : outOfScope || flowDimmed
            ? canJump && !outOfScope
              ? 'var(--story-portal-opacity, 0.2)'
              : FLOW_HIGHLIGHT_STYLES.dimOpacity
            : flowOpacity,
        boxShadow: readingReceipt
          ? `0 0 0 5px ${token.tint}`
          : !reading && flowColor && !frozen && progress !== 'upcoming'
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
        borderLeftColor:
          !reading && standard && !frozen ? token.stroke : borderColor,
        ...(reading && {
          borderWidth: readingReceipt ? 1.5 : 1,
          color: token.text,
        }),
        backgroundColor: standard ? 'var(--color-surface)' : token.businessFill,
        borderRadius:
          compact && !reading
            ? standard
              ? 10
              : box.height / 2
            : (presentation.radius ?? token.radius),
      }}
      onClick={(event) => interactive && activate(event)}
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
      {ringColor && !reading && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[3px] rounded-[inherit] border-2"
          style={{
            borderColor: ringColor,
            borderStyle: participantRole === 'recipient' ? 'dashed' : 'solid',
          }}
        />
      )}
      {ringColor && !reading && (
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
          (!reading &&
            (flowOverlay.isStart ||
              flowOverlay.isEnd ||
              flowOverlay.isForkPoint))) && (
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
            {!reading && flowOverlay.isStart && <span>起</span>}
            {!reading && flowOverlay.isForkPoint && (
              <span>从第 {flowOverlay.forkSequence} 步转入</span>
            )}
            {!reading && flowOverlay.isEnd && <span>终</span>}
          </span>
        )}
      {!standard && routeLabels && (routeLabel || summary.rules.length > 0) && (
        <span
          data-node-contract=""
          title={[routeLabel, ...summary.rules].filter(Boolean).join(' · ')}
          className={cn(
            'pointer-events-none absolute z-1 rounded border border-border bg-surface px-1 font-mono text-[9px] text-secondary-foreground',
            reading ? 'top-full right-1 mt-1' : '-right-1 -bottom-1',
          )}
        >
          {[
            routeLabel?.split(' ')[0],
            summary.rules.length ? `CEL ${summary.rules.length}` : undefined,
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      )}
      {responsibility}
      {reading ? (
        <div className="px-3">
          <div
            className={cn(
              'flex items-center justify-center gap-1.5 text-[14px] font-semibold',
              readingReceipt && 'text-base',
            )}
          >
            <ReadingIcon aria-hidden="true" className="size-4 shrink-0" />
            <span className="truncate" title={displayLabel}>
              {displayLabel}
            </span>
          </div>
          {receiptSummary}
        </div>
      ) : (
        <>
          <NodeHeader
            label={displayLabel}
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
              {receiptSummary || (!compact && children)}
              {!compact && badges}
            </div>
          )}
          {!compact &&
            (step && status ? (
              <div className="h-6 shrink-0" />
            ) : standard && capabilities.inspectable ? (
              <NodeTelemetryStrip
                summary={summary}
                routeLabel={routeLabels?.get(entity.id)}
              />
            ) : (
              <div
                data-node-business-strip=""
                className="flex h-6 shrink-0 items-center px-2 text-[9px]"
              >
                {!standard && partyBadge && (
                  <PartyBadge
                    party={partyBadge}
                    instanceName={data.storySigner}
                  />
                )}
              </div>
            ))}
        </>
      )}
    </div>
  );
  const node = (
    <div
      className="group/story-portal relative grid grid-cols-1 grid-rows-[minmax(0,1fr)_24px_1px] hover:[--story-portal-opacity:0.75] focus-within:[--story-portal-opacity:0.75]"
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
      {canJump ? (
        <Popover open={jumpOpen} onOpenChange={setJumpOpen}>
          <PopoverAnchor asChild>{card}</PopoverAnchor>
          <PopoverContent
            aria-label="在业务故事中走查"
            data-canvas-control=""
            className="max-h-64 overflow-auto"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              cardRef.current?.focus();
            }}
          >
            <p className="mb-1 text-xs font-semibold">在业务故事中走查</p>
            {storyRefs.map(
              ({ flowId, sequence, stepNumber, title, journey }) => (
                <Button
                  key={`${flowId}:${sequence}`}
                  size="xs"
                  variant="ghost"
                  className="w-full justify-start"
                  onClick={() => {
                    setJumpOpen(false);
                    onNavigateStory?.(flowId, sequence, entity.label);
                  }}
                >
                  {journey ? '旅程 · ' : ''}
                  {title} · 第 {stepNumber} 步
                </Button>
              ),
            )}
            <Button
              size="xs"
              variant="ghost"
              className="w-full justify-start"
              onClick={() => {
                setJumpOpen(false);
                onSelectNode(entity.id, false);
              }}
            >
              选择对象
            </Button>
          </PopoverContent>
        </Popover>
      ) : (
        card
      )}
      {storyCount > 0 && !reading && (
        <span
          className={cn(
            'pointer-events-none absolute right-1 bottom-1 rounded border border-border bg-surface px-1 text-[10px] text-muted-foreground',
            canJump &&
              !jumpOpen &&
              'opacity-0 group-hover/story-portal:opacity-100 group-focus-within/story-portal:opacity-100',
          )}
        >
          +{storyCount} 故事
        </span>
      )}
      {/* Shares the reserved bottom row without nesting its action inside the card button. */}
      {step && status && <LiveChainBar step={step} status={status} />}
      {sequenceBadge && (
        <div
          className="absolute -top-2 -left-2 z-2"
          style={{
            opacity: flowOpacity,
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
          {collapsed.map(
            ({ contextId, label, requestCount, negotiationCount }) => {
              const count =
                negotiationCount === undefined
                  ? `${requestCount} 项履约`
                  : `${negotiationCount} 类协商凭证`;
              return (
                <Button
                  key={contextId}
                  type="button"
                  size="xs"
                  variant="outline"
                  className="max-w-full shrink-0"
                  data-context-toggle={contextId}
                  aria-label={`展开上下文：${label}，${count}`}
                  aria-expanded={false}
                  onClick={(event) => {
                    event.stopPropagation();
                    onFoldContext?.(contextId, false);
                  }}
                >
                  <span className="truncate">
                    {count} · 展开
                    {collapsed.length > 1 ? label : '上下文'}
                  </span>
                </Button>
              );
            },
          )}
        </div>
      )}
      {flowOverlay?.ghostConfirmation && !outOfScope && (
        <Button
          type="button"
          size="xs"
          variant="outline"
          className="nodrag nopan absolute top-full left-0 mt-1 border-dashed"
          onClick={() => {
            if (!explicitStoryNavigation) onSelect(entity.id, false);
            else if (currentStep !== undefined) onSelectFlowStep(currentStep);
          }}
        >
          确认凭证待补齐
        </Button>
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
      {providers.length > 0 && !outOfScope && (
        <div className="nodrag nopan absolute top-full left-0 z-2 flex flex-col items-start gap-1">
          {providers.map(({ flowId, sequence, title }) => (
            <Button
              key={flowId}
              size="xs"
              variant="outline"
              onClick={(event) => {
                event.stopPropagation();
                onNavigateStory?.(flowId, sequence, entity.label);
              }}
            >
              扮演实现：{title} ↗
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
            }}
          >
            选择对象
          </ContextMenuItem>
          {onViewConcept && (
            <ContextMenuItem onSelect={() => onViewConcept(entity.id)}>
              查看概念词典
            </ContextMenuItem>
          )}
        </ContextMenuGroup>
        {!explicitStoryNavigation && storyRefs.length > 0 && (
          <ContextMenuSub>
            <ContextMenuSubTrigger>在业务故事中走查 ▸</ContextMenuSubTrigger>
            <ContextMenuSubContent>
              {storyRefs.map(({ flowId, sequence, stepNumber, title }) => (
                <ContextMenuItem
                  key={`${flowId}:${sequence}`}
                  onSelect={() =>
                    onNavigateStory?.(flowId, sequence, entity.label)
                  }
                >
                  {title} · 第 {stepNumber} 步
                </ContextMenuItem>
              ))}
            </ContextMenuSubContent>
          </ContextMenuSub>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
