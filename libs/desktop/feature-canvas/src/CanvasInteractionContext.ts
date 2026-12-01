import { createContext, useContext } from 'react';

import type {
  CanvasViewMode,
  FlowForkChip,
  CollapsedContextProjection,
} from '@evidence-poc/evidence-canvas-interaction';
import type {
  CanvasQuickMutatorActions,
  CanvasAiIntent,
} from '@evidence-poc/desktop-contracts/canvas';
import type { DomainGraph } from '@evidence-poc/evidence-model-core';

export interface CanvasInteraction {
  viewMode: CanvasViewMode;
  flowActive: boolean;
  isPlaying?: boolean;
  onSelectFork?: (fork: FlowForkChip) => void;
  activeFlowStep: number | null;
  onSelectFlowStep: (sequence: number | null) => void;
  onPreviewFlowStep: (sequence: number | null) => void;
  onHoverEdge: (edgeId: string | null) => void;
  graph: DomainGraph;
  onQuickMutate?: CanvasQuickMutatorActions;
  onDispatchIntent?: (intent: CanvasAiIntent) => void;
  onInspect?: () => void;
  focusedContractId?: string;
  placeholders?: CollapsedContextProjection['placeholders'];
  edgeOrigins?: CollapsedContextProjection['edgeOrigins'];
  unboundContextRoles?: ReadonlySet<string>;
  onFoldContext?: (contextId: string, collapsed: boolean) => void;
  onSelectNode: (nodeId: string, additive: boolean) => void;
  onSelectEdge: (edgeId: string) => void;
}

const CanvasInteractionContext = createContext<CanvasInteraction | null>(null);

export const CanvasInteractionProvider = CanvasInteractionContext.Provider;

export const useCanvasInteraction = (): CanvasInteraction => {
  const value = useContext(CanvasInteractionContext);

  if (value === null) {
    throw new Error('画布节点必须渲染在 CanvasInteractionProvider 内。');
  }

  return value;
};
