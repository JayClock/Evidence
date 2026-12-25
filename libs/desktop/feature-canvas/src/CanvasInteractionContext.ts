import { createContext, useContext } from 'react';

import type {
  CanvasViewMode,
  FlowForkChip,
  CollapsedContextProjection,
} from '@evidence/canvas-interaction';
import type {
  CanvasAiIntent,
  CanvasQuickMutatorActions,
} from '@evidence/desktop-contracts/canvas';
import type { DomainGraph, EntityStoryRef } from '@evidence/model-core';

export interface CanvasInteraction {
  viewMode: CanvasViewMode;
  routeLabels?: ReadonlyMap<string, string>;
  flowActive: boolean;
  reading?: { receiptId: string; routeLabel?: string };
  explicitStoryNavigation?: boolean;
  selectStoryOnActivate?: boolean;
  isPlaying?: boolean;
  onSelectFork?: (fork: FlowForkChip) => void;
  activeFlowId?: string;
  entityToStories?: ReadonlyMap<string, readonly EntityStoryRef[]>;
  providersBySlot?: ReadonlyMap<string, readonly EntityStoryRef[]>;
  onNavigateStory?: (
    flowId: string,
    sequence?: number,
    viaLabel?: string,
  ) => void;
  activeFlowStep: number | null;
  onSelectFlowStep: (sequence: number | null) => void;
  onPreviewFlowStep: (sequence: number | null) => void;
  onHoverEdge: (edgeId: string | null) => void;
  graph: DomainGraph;
  onQuickMutate?: CanvasQuickMutatorActions;
  onDispatchIntent?: (intent: CanvasAiIntent) => Promise<boolean>;
  focusedContractId?: string;
  placeholders?: CollapsedContextProjection['placeholders'];
  edgeOrigins?: CollapsedContextProjection['edgeOrigins'];
  onOpenDomain?: (id: string) => void;
  onViewConcept?: (entityId?: string) => void;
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
