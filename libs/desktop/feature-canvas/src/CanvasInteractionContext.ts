import { createContext, useContext } from 'react';

import type {
  CanvasViewMode,
  FlowForkChip,
  CollapsedContextProjection,
} from '@evidence-poc/evidence-canvas-interaction';
import type { CanvasEvidenceClarification } from './EvidenceInquiryPopover';

export interface CanvasInteraction {
  viewMode: CanvasViewMode;
  flowActive: boolean;
  isPlaying?: boolean;
  onSelectFork?: (fork: FlowForkChip) => void;
  activeFlowStep: number | null;
  onSelectFlowStep: (sequence: number | null) => void;
  onPreviewFlowStep: (sequence: number | null) => void;
  hoveredNodeId: string | null;
  onHoverNode: (nodeId: string | null) => void;
  onHoverEdge: (edgeId: string | null) => void;
  clarification?: CanvasEvidenceClarification;
  focusedContractId?: string;
  placeholders?: CollapsedContextProjection['placeholders'];
  unboundContextRoles?: ReadonlySet<string>;
  onFoldContext?: (contextId: string, collapsed: boolean) => void;
  onCreateContext?: (contextRoleId: string) => void;
  onSelect: (nodeId: string) => void;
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
