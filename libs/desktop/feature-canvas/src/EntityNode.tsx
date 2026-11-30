import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Button } from '@evidence-poc/desktop-ui-kit';

import { useCanvasInteraction } from './CanvasInteractionContext';
import { NodeCard } from './NodeCard';
import { EvidenceInquiryPopover } from './EvidenceInquiryPopover';
import type { ContextFlowNode, EntityFlowNode } from './useReactFlowAdapter';

export const EntityNode = ({ data }: NodeProps<EntityFlowNode>) => {
  const {
    viewMode,
    onHoverNode,
    onSelect,
    clarification,
    placeholders,
    unboundContextRoles,
    onCreateContext,
    onFoldContext,
  } = useCanvasInteraction();
  const { entity, box } = data.node;
  const collapsed = placeholders?.get(entity.id);
  const canCreate =
    unboundContextRoles?.has(entity.id) && onCreateContext !== undefined;
  const hasAction = !!(collapsed?.length || canCreate);
  const inquiry =
    !data.outOfScope && entity.category === 'evidence'
      ? clarification
      : undefined;
  const card = (
    <NodeCard
      node={data.node}
      viewMode={viewMode}
      summary={data.summary}
      selected={data.selected}
      highlighted={data.highlighted}
      dimmed={data.dimmed}
      outOfScope={data.outOfScope}
      hasClarification={inquiry !== undefined}
      hasContextAction={hasAction}
      virtual={entity.id.startsWith('__collapsed_ctx:')}
      onHover={onHoverNode}
      onSelect={onSelect}
    />
  );

  return (
    <div className="relative" style={{ width: box.width, height: box.height }}>
      {inquiry ? (
        <EvidenceInquiryPopover
          nodeId={entity.id}
          label={entity.label}
          width={box.width}
          height={box.height}
          inquiry={inquiry}
        >
          {card}
        </EvidenceInquiryPopover>
      ) : (
        card
      )}
      {hasAction && !data.outOfScope && (
        <div className="nodrag nopan nowheel absolute inset-x-1 bottom-1 flex max-h-1/2 flex-col items-start gap-0.5 overflow-auto">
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
                onFoldContext?.(contextId, false, event.currentTarget);
              }}
            >
              <span className="truncate">
                {requestCount} 项履约 · 展开
                {collapsed.length > 1 ? label : '上下文'}
              </span>
            </Button>
          ))}
          {canCreate && (
            <Button
              type="button"
              size="xs"
              variant="outline"
              aria-label={`创建合约上下文：${entity.label}`}
              onClick={() => onCreateContext(entity.id)}
            >
              创建合约上下文
            </Button>
          )}
        </div>
      )}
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
    </div>
  );
};

const CONTEXT_FILL = {
  contract: 'rgba(255, 250, 240, 0.55)',
  pre_contract: 'rgba(243, 244, 255, 0.55)',
  domain: 'rgba(240, 247, 242, 0.55)',
} as const;

/**
 * A Context boundary: the paper the notes are pinned to.
 *
 * The React Flow wrapper handles hover and treats clicks on this paper like
 * clicks on the pane. The tint itself does not handle pointer events.
 */
export const ContextGroupNode = ({ data }: NodeProps<ContextFlowNode>) => {
  const { focusedContractId, onFoldContext } = useCanvasInteraction();
  return (
    <div
      role="group"
      aria-label={data.label}
      data-context-id={data.contextId}
      className={[
        'h-full w-full rounded-lg border border-dashed transition-opacity duration-150',
        data.dimmed ? 'opacity-30' : 'opacity-100',
      ].join(' ')}
      style={{
        opacity: data.outOfScope ? 0.15 : undefined,
        pointerEvents: 'none',
        backgroundColor: CONTEXT_FILL[data.kind],
        borderColor: data.highlighted ? '#2f5d8f' : 'rgba(120, 128, 140, 0.45)',
      }}
    >
      <div className="absolute inset-x-4 top-2 flex items-center gap-2 text-[11px] font-medium tracking-wide text-[#4b5563]">
        <span className="truncate">{data.label}</span>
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
              aria-label={`收起为上下文角色：${data.label}`}
              onClick={(event) => {
                event.stopPropagation();
                onFoldContext(data.contextId, true, event.currentTarget);
              }}
            >
              收起为 &lt;context&gt;
            </Button>
          )}
      </div>
    </div>
  );
};
