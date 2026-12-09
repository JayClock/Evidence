import type { ComponentType } from 'react';
import type { ContextNodeType } from '@evidence/canvas-interaction';
import type { NodeProps } from '@xyflow/react';
import type {
  ContextFlowNode,
  ContextNodeData,
} from '../../useReactFlowAdapter';
import { nodeCapabilities, type CanvasNodeStrategy } from '../registry';
import {
  ContextGroupShell,
  type ContextPaper,
} from '../shared/ContextGroupShell';

export const contextPaper: ContextPaper = {
  fill: 'color-mix(in srgb, var(--color-surface) 72%, transparent)',
  border: 'var(--color-border-strong)',
};

export function createContextStrategy<T extends ContextNodeType>(
  type: T,
  paper = contextPaper,
  HeaderExtra?: ComponentType<{ data: ContextNodeData }>,
) {
  function ContextNode({ data }: NodeProps<ContextFlowNode>) {
    return (
      <ContextGroupShell
        data={data}
        paper={paper}
        headerExtra={HeaderExtra && <HeaderExtra data={data} />}
      />
    );
  }
  return {
    type,
    component: ContextNode,
    capabilities: nodeCapabilities(type),
    presentation: { minimapColor: () => paper.border },
  } satisfies CanvasNodeStrategy<T>;
}
