import type {
  CanvasAiIntent,
  CanvasQuickMutatorActions,
} from '@evidence-poc/desktop-contracts/canvas';
import type {
  DomainGraph,
  ModelSelection,
} from '@evidence-poc/evidence-model-core';
import { MultiSelectionSummary } from './inspector/MultiSelectionSummary';
import { RelationshipInspector } from './inspector/RelationshipInspector';
import { EntityInspectorPane } from './inspector/EntityInspectorPane';
import { OverviewInspectorPane } from './inspector/OverviewInspectorPane';
import { paneClass } from './inspector/InspectorCard';

import type { DeliveryCandidateRoute } from '@evidence-poc/desktop-contracts/delivery';

export interface RightInspectorProps {
  routes?: readonly DeliveryCandidateRoute[];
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
}

/** Selection details and model overview inside the workbench’s right pane. */
export const RightInspector = ({
  routes,
  onOpenDelivery,
  onPlayStory,
  gateReport = null,
  graph,
  selection,
  quickMutate,
  onDispatchIntent,
  onSelectNode,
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
            key={selection.attributeName}
            graph={graph}
            entity={entity}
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
      routes={routes}
      gateReport={gateReport}
      onPlayStory={onPlayStory}
      onOpenDelivery={onOpenDelivery}
    />
  );
};
