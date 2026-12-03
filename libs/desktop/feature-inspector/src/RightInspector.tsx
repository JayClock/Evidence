import { useEffect, useState } from 'react';
import { Button } from '@evidence-poc/desktop-ui-kit';
import type {
  CanvasAiIntent,
  CanvasQuickMutatorActions,
} from '@evidence-poc/desktop-contracts/canvas';
import type { EntityAST } from '@evidence-poc/evidence-schema';
import type {
  DomainGraph,
  ModelSelection,
} from '@evidence-poc/evidence-model-core';
import { MultiSelectionSummary } from './inspector/MultiSelectionSummary';
import { RelationshipInspector } from './inspector/RelationshipInspector';
import { EntityInspectorPane } from './inspector/EntityInspectorPane';
import { KeyDataLedgerSheet } from './inspector/KeyDataLedgerSheet';
import { OverviewInspectorPane } from './inspector/OverviewInspectorPane';
import { footerClass, paneClass } from './inspector/InspectorCard';

import type { DeliveryCandidateRoute } from '@evidence-poc/desktop-contracts/delivery';

export interface RightInspectorProps {
  routes?: readonly DeliveryCandidateRoute[];
  onToggleRoute?: (id: string, checked: boolean) => void;
  onOpenDelivery?: () => void;
  onPlayStory?: (storyId?: string) => void;
  active?: boolean;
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

/** Schema-driven entity inspection inside the workbench’s right pane. */
export const RightInspector = ({
  routes,
  onToggleRoute,
  onOpenDelivery,
  onPlayStory,
  active = true,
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
        <SelectedInspector
          key={entity.id}
          routes={routes}
          onToggleRoute={onToggleRoute}
          onOpenDelivery={onOpenDelivery}
          entity={entity}
          active={active}
          graph={graph}
          quickMutate={quickMutate}
          onDispatchIntent={onDispatchIntent}
          selection={selection}
        />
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

const SelectedInspector = ({
  routes,
  onToggleRoute,
  onOpenDelivery,
  entity,
  active,
  graph,
  selection,
  quickMutate,
  onDispatchIntent,
}: RightInspectorProps & {
  selection: Extract<ModelSelection, { kind: 'entities' }>;
  entity: EntityAST;
  active: boolean;
}) => {
  const [studioOpen, setStudioOpen] = useState(false);
  const attributeCount = entity.attributes?.length ?? 0;

  useEffect(() => {
    if (!active || attributeCount === 0) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        event.defaultPrevented ||
        event.isComposing ||
        !event.altKey ||
        event.code !== 'KeyL' ||
        (target instanceof Element &&
          target.closest(
            'input, textarea, select, [contenteditable="true"], [role="dialog"]',
          ))
      )
        return;
      event.preventDefault();
      setStudioOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, attributeCount]);

  return (
    <>
      <div className={paneClass}>
        <EntityInspectorPane
          key={selection.attributeName}
          graph={graph}
          entity={entity}
          quickMutate={quickMutate}
          onDispatchIntent={onDispatchIntent}
          routes={routes}
          onToggleRoute={onToggleRoute}
          onOpenDelivery={onOpenDelivery}
          selectedAttribute={selection.attributeName}
        />
      </div>
      {attributeCount > 0 && (
        <div className={footerClass}>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="w-full justify-between"
            onClick={() => setStudioOpen(true)}
          >
            <span className="truncate">查看核心要素台账</span>
            <kbd className="shrink-0 text-[10px] text-muted-foreground">
              Alt+L
            </kbd>
          </Button>
        </div>
      )}
      {active && studioOpen ? (
        <KeyDataLedgerSheet
          entity={entity}
          graph={graph}
          initialAttribute={selection.attributeName}
          onClose={() => setStudioOpen(false)}
        />
      ) : null}
    </>
  );
};
