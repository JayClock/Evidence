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
import { BusinessEntityPane } from './inspector/BusinessEntityPane';
import { DevEntityPane } from './inspector/DevEntityPane';
import { KeyDataLedgerSheet } from './inspector/KeyDataLedgerSheet';
import { BusinessOverviewPane } from './inspector/BusinessOverviewPane';
import { DevOverviewPane } from './inspector/DevOverviewPane';
import { footerClass, paneClass } from './inspector/InspectorCard';

import type { DeliveryCandidateRoute } from '@evidence-poc/desktop-contracts/delivery';

export interface RightInspectorProps {
  devMode: boolean;
  ledgerHeaderAction?: React.ReactNode;
  routes?: readonly DeliveryCandidateRoute[];
  onToggleRoute?: (id: string, checked: boolean) => void;
  exposedCouplingCount?: number;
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
  devMode,
  ledgerHeaderAction,
  routes,
  onToggleRoute,
  exposedCouplingCount,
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
            devMode={devMode}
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
          key={`${entity.id}:${devMode}`}
          devMode={devMode}
          routes={routes}
          onToggleRoute={onToggleRoute}
          onOpenDelivery={onOpenDelivery}
          ledgerHeaderAction={ledgerHeaderAction}
          entity={entity}
          active={active}
          graph={graph}
          quickMutate={quickMutate}
          onDispatchIntent={onDispatchIntent}
          selection={selection}
        />
      );
  }
  return devMode ? (
    <DevOverviewPane
      graph={graph}
      routes={routes}
      gateReport={gateReport}
      exposedCouplingCount={exposedCouplingCount}
      onOpenDelivery={onOpenDelivery}
    />
  ) : (
    <BusinessOverviewPane graph={graph} onPlayStory={onPlayStory} />
  );
};

const SelectedInspector = ({
  devMode,
  ledgerHeaderAction,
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
    if (!devMode || !active || attributeCount === 0) return;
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
  }, [devMode, active, attributeCount]);

  return (
    <>
      <div className={paneClass}>
        {devMode ? (
          <DevEntityPane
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
        ) : (
          <BusinessEntityPane
            graph={graph}
            entity={entity}
            quickMutate={quickMutate}
          />
        )}
      </div>
      {devMode && attributeCount > 0 && (
        <footer className={footerClass}>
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
        </footer>
      )}
      {devMode && active && studioOpen ? (
        <KeyDataLedgerSheet
          headerAction={ledgerHeaderAction}
          entity={entity}
          graph={graph}
          initialAttribute={selection.attributeName}
          onClose={() => setStudioOpen(false)}
        />
      ) : null}
    </>
  );
};
