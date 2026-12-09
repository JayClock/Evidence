import type { ReactNode } from 'react';
import { ReactFlowProvider, type NodeProps } from '@xyflow/react';
import type { CanvasViewMode, LayoutNode } from '@evidence/canvas-interaction';
import { createDomainGraph } from '@evidence/model-core';
import { createEmptyDomainModel } from '@evidence/schema';
import { TooltipProvider } from '@evidence/desktop-ui-kit';
import {
  CanvasInteractionProvider,
  type CanvasInteraction,
} from '../CanvasInteractionContext';
import type { EntityNodeData } from '../useReactFlowAdapter';
import { NODE_TYPES } from './index';

const graph = createDomainGraph(createEmptyDomainModel());
const noop = () => undefined;

export function TestNodeProviders({
  viewMode,
  interaction,
  children,
}: {
  viewMode: CanvasViewMode;
  interaction?: Partial<CanvasInteraction>;
  children: ReactNode;
}) {
  return (
    <ReactFlowProvider>
      <CanvasInteractionProvider
        value={{
          graph,
          viewMode,
          flowActive: false,
          activeFlowStep: null,
          onSelectFlowStep: noop,
          onPreviewFlowStep: noop,
          onHoverEdge: noop,
          onSelectNode: noop,
          onSelectEdge: noop,
          ...interaction,
        }}
      >
        <TooltipProvider>{children}</TooltipProvider>
      </CanvasInteractionProvider>
    </ReactFlowProvider>
  );
}

export function testNodeProps(id: string) {
  return {
    id,
    isConnectable: false,
    zIndex: 0,
    selectable: true,
    deletable: false,
    draggable: false,
    dragging: false,
    selected: false,
    positionAbsoluteX: 0,
    positionAbsoluteY: 0,
  } satisfies Omit<NodeProps, 'data' | 'type'>;
}

export function TestLeafNode({
  node,
  viewMode,
  onSelect = noop,
  interaction,
  ...data
}: Pick<EntityNodeData, 'node' | 'summary'> &
  Partial<EntityNodeData> & {
    node: LayoutNode;
    viewMode: CanvasViewMode;
    onSelect?: CanvasInteraction['onSelectNode'];
    interaction?: Partial<CanvasInteraction>;
  }) {
  const Strategy = NODE_TYPES[node.nodeType];
  if (!Strategy) throw new Error(`Unregistered node type: ${node.nodeType}`);
  return (
    <TestNodeProviders
      viewMode={viewMode}
      interaction={{ onSelectNode: onSelect, ...interaction }}
    >
      <Strategy
        {...testNodeProps(node.nodeId)}
        type={node.nodeType}
        data={
          {
            selected: false,
            primarySelected: data.selected ?? false,
            highlighted: false,
            dimmed: false,
            outOfScope: false,
            stepMuted: false,
            fallbackSteps: [],
            ...data,
            node: { ...node, box: { ...node.box, x: 0, y: 0 } },
          } satisfies EntityNodeData
        }
      />
    </TestNodeProviders>
  );
}
