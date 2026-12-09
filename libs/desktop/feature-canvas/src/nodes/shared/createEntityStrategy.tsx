import type {
  EntityLeafNodeType,
  VirtualNodeType,
} from '@evidence/canvas-interaction';
import type { NodeProps } from '@xyflow/react';
import type {
  CollapsedContextFlowNode,
  EntityFlowNode,
  EntityNodeData,
} from '../../useReactFlowAdapter';
import {
  nodeCapabilities,
  type CanvasNodeStrategy,
  type LeafPresentation,
} from '../registry';
import { EntityNodeShell, type EntityNodeContent } from './EntityNodeShell';
import { NodeBadges } from './NodeBadges';

type RenderContent = (
  data: EntityNodeData,
  standard: boolean,
  hasFlow: boolean,
) => EntityNodeContent;

export function createEntityStrategy<
  T extends EntityLeafNodeType | VirtualNodeType,
>(
  type: T,
  config: Omit<LeafPresentation, 'minimapColor'>,
  renderContent: RenderContent = ({ summary }, standard) => ({
    badges: (
      <NodeBadges summary={summary} partyBadge={null} standard={standard} />
    ),
  }),
) {
  const capabilities = nodeCapabilities(type);
  const presentation: LeafPresentation = {
    ...config,
    minimapColor: () => config.token.stroke,
  };
  function StrategyNode({
    data,
  }: NodeProps<EntityFlowNode | CollapsedContextFlowNode>) {
    return (
      <EntityNodeShell
        data={data}
        capabilities={capabilities}
        presentation={presentation}
        content={(standard, hasFlow) => renderContent(data, standard, hasFlow)}
      />
    );
  }
  return {
    type,
    component: StrategyNode,
    capabilities,
    presentation,
  } satisfies CanvasNodeStrategy<T>;
}
