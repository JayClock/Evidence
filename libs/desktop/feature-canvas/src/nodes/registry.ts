import {
  getNodeDescriptor,
  type CanvasNodeType,
} from '@evidence/canvas-interaction';
import type { CATEGORY_TOKENS } from '@evidence/desktop-ui-kit';
import type { Node, NodeTypes } from '@xyflow/react';

export interface NodeCapabilities {
  isContainer: boolean;
  selectable: boolean;
  inspectable: boolean;
  supportsFlowPreview: boolean;
  supportsLiveChain: boolean;
  showEntityIdentityInStandard: boolean;
  showMetaFooterInStandard: boolean;
}

interface NodePresentation {
  diagramType?: string;
  momentLabel?: string;
  partyBadge?: boolean;
  minimapColor: (node: Node) => string;
}

export interface LeafPresentation extends NodePresentation {
  diagramType: string;
  token: (typeof CATEGORY_TOKENS)[keyof typeof CATEGORY_TOKENS];
  radius?: number;
}

export interface CanvasNodeStrategy<T extends CanvasNodeType = CanvasNodeType> {
  type: T;
  component: NodeTypes[string];
  capabilities: NodeCapabilities;
  presentation: NodePresentation;
}

export type CanvasNodeStrategyManifest = {
  [T in CanvasNodeType]: CanvasNodeStrategy<T>;
};

export function nodeCapabilities(type: CanvasNodeType): NodeCapabilities {
  const { isContainer, isVirtual } = getNodeDescriptor(type);
  const canInspect = !isContainer && !isVirtual;
  return {
    isContainer,
    selectable: canInspect,
    inspectable: canInspect,
    supportsFlowPreview: !isContainer,
    supportsLiveChain: canInspect,
    showEntityIdentityInStandard: canInspect,
    showMetaFooterInStandard: canInspect,
  };
}

export function buildReactFlowNodeTypes(
  manifest: CanvasNodeStrategyManifest,
): NodeTypes {
  return Object.freeze(
    Object.fromEntries(
      Object.entries(manifest).map(([type, strategy]) => [
        type,
        strategy.component,
      ]),
    ),
  );
}
