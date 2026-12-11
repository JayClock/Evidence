import type {
  CanvasAiIntent,
  CanvasQuickMutatorActions,
} from '@evidence/desktop-contracts/canvas';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import type { DomainGraph, EntityStoryRef } from '@evidence/model-core';
import type { ModelSelection } from '@evidence/model-session';
import { MultiSelectionSummary } from './inspector/MultiSelectionSummary';
import { RelationshipInspector } from './inspector/RelationshipInspector';
import { EntityInspectorPane } from './inspector/EntityInspectorPane';
import { OverviewInspectorPane } from './inspector/OverviewInspectorPane';
import { paneClass } from './inspector/InspectorCard';
import type { FlowStepRouteContext } from '@evidence/api/delivery';

export interface RightInspectorProps {
  delivery?: {
    engineeringLens: boolean;
    preview: Pick<
      LiveDeliveryPreview,
      'candidateRoutes' | 'issues' | 'preview' | 'storyFlows'
    > | null;
    stale?: boolean;
    flowStepRoute: FlowStepRouteContext | null;
  };
  onOpenDelivery?: () => void;
  onPlayStory?: (storyId?: string) => void;
  gateReport?: {
    blockCount: number;
    warnCount: number;
    isStageGateReady: boolean;
    breakingChangeCount?: number;
  } | null;
  graph: DomainGraph;
  selection: ModelSelection;
  quickMutate?: CanvasQuickMutatorActions;
  onDispatchIntent?: (intent: CanvasAiIntent) => Promise<boolean>;
  onSelectNode?: (id: string) => void;
  entityToStories?: ReadonlyMap<string, readonly EntityStoryRef[]>;
  onNavigateStory?: (
    flowId: string,
    sequence: number,
    viaLabel?: string,
  ) => void;
}

/** Selection details and model overview inside the workbench’s right pane. */
export const RightInspector = ({
  delivery,
  onOpenDelivery,
  onPlayStory,
  gateReport = null,
  graph,
  selection,
  quickMutate,
  onDispatchIntent,
  onSelectNode,
  entityToStories,
  onNavigateStory,
}: RightInspectorProps) => {
  if (selection.kind === 'relationship') {
    const edge = graph.getRelationship(selection.edgeId);
    if (edge)
      return (
        <div className={paneClass}>
          <RelationshipInspector
            graph={graph}
            edge={edge}
            quick={quickMutate}
            onDispatchIntent={onDispatchIntent}
            onSelectNode={onSelectNode}
          />
        </div>
      );
  }
  if (selection.kind === 'entities') {
    if (graph.getEntity(selection.primaryId) && selection.nodeIds.length > 1)
      return (
        <div className={paneClass}>
          <MultiSelectionSummary graph={graph} ids={selection.nodeIds} />
        </div>
      );
    const entity = graph.getEntity(selection.primaryId);
    if (entity)
      return (
        <div key={entity.id} className={paneClass}>
          <EntityInspectorPane
            graph={graph}
            entity={entity}
            storyRefs={entityToStories?.get(entity.id)}
            onNavigateStory={onNavigateStory}
            quickMutate={quickMutate}
            onDispatchIntent={onDispatchIntent}
            selectedAttribute={selection.attributeName}
          />
        </div>
      );
  }
  return (
    <OverviewInspectorPane
      graph={graph}
      delivery={delivery}
      gateReport={gateReport}
      onPlayStory={onPlayStory}
      onOpenDelivery={onOpenDelivery}
    />
  );
};
