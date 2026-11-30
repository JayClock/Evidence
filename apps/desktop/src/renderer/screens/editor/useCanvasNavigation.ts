import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { computeContextScope } from '@evidence-poc/evidence-canvas-interaction';
import type { SensorIssue } from '@evidence-poc/evidence-agent-sensors/browser';
import {
  isContextEntity,
  isContractContext,
} from '@evidence-poc/evidence-schema';
import type { ZoomDirection } from '@evidence-poc/desktop-feature-canvas';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';

export const useCanvasNavigation = (
  state: EditorSessionState,
  surfaces: EditorSurfaces,
) => {
  const {
    canvasMemory,
    canvasStageRef,
    expandRightRail,
    ledgerActive,
    storyActive,
    selectedScope,
    setSelectedScope,
    setContextCollapsed,
    setDetailContext,
    setOverviewOpen,
    workspaceView: { returnToGraph },
    closeStory,
  } = surfaces;
  const focusedContractId = useMemo(
    () =>
      (selectedScope &&
        state.graph.contextPath(selectedScope).find(isContractContext)?.id) ||
      state.document.manifest.entryContextRefs.find((id) =>
        isContractContext(state.graph.getEntity(id)),
      ) ||
      state.graph.entities().find(isContractContext)?.id,
    [selectedScope, state.graph, state.document.manifest.entryContextRefs],
  );
  const hiddenOwners = state.canvas.projection.hiddenOwners;
  const revealOwners = useCallback(
    (ref: string) => {
      const edge = state.graph.getRelationship(ref);
      for (const endpoint of edge ? [edge.sourceRef, edge.targetRef] : [ref]) {
        const owner = hiddenOwners.get(endpoint);
        if (owner) setContextCollapsed(owner, false);
      }
    },
    [state.graph, hiddenOwners, setContextCollapsed],
  );
  useEffect(() => {
    if (focusedContractId) setContextCollapsed(focusedContractId, false);
    if (state.selection.nodeId) revealOwners(state.selection.nodeId);
  }, [
    focusedContractId,
    state.selection.nodeId,
    revealOwners,
    setContextCollapsed,
  ]);
  const foldContext = useCallback(
    (id: string, collapsed: boolean) => {
      if (collapsed && id === focusedContractId) return;
      const selection = state.session.getSelection().nodeId;
      const node = selection && state.layout.nodeById.get(selection);
      if (
        collapsed &&
        (selection === id ||
          (node &&
            node.contextId &&
            state.graph
              .contextPath(node.contextId)
              .some((context) => context.id === id)))
      )
        state.session.clearSelection();
      setContextCollapsed(id, collapsed);
    },
    [
      focusedContractId,
      state.graph,
      state.layout,
      state.session,
      setContextCollapsed,
    ],
  );
  const scope = useMemo(
    () => computeContextScope(state.canvas.layout, selectedScope),
    [state.canvas.layout, selectedScope],
  );
  const changeScope = useCallback(
    (contextId: string | null) => {
      const next = computeContextScope(state.layout, contextId);
      if (contextId) revealOwners(contextId);
      if (
        next &&
        state.selection.nodeId !== null &&
        !next.nodeIds.has(state.selection.nodeId)
      )
        state.session.clearSelection();
      setSelectedScope(next?.contextId ?? null);
    },
    [
      state.layout,
      state.selection.nodeId,
      state.session,
      revealOwners,
      setSelectedScope,
    ],
  );
  // Deletion/undo and selection from inspectors, sensors or MCP must never
  // leave the editor inspecting an invisible, non-interactive object.
  useEffect(() => {
    if (state.layoutError !== null) return;
    if (
      selectedScope !== null &&
      (scope === null ||
        (state.selection.nodeId !== null &&
          !scope.nodeIds.has(state.selection.nodeId)))
    )
      setSelectedScope(null);
  }, [
    selectedScope,
    scope,
    state.selection.nodeId,
    state.layoutError,
    setSelectedScope,
  ]);
  const [focusRequest, setFocusRequest] = useState<{
    nodeId: string;
    token: number;
  } | null>(null);
  const [zoomCommand, setZoomCommand] = useState<{
    direction: ZoomDirection;
    token: number;
  } | null>(null);
  const tokenRef = useRef(0);

  useEffect(() => {
    if (storyActive) {
      setFocusRequest(null);
      setZoomCommand(null);
    }
  }, [storyActive]);

  // The table and the graph share one selection, so leaving the ledger lands on
  // the object that was being read instead of the fit-to-content corner.
  const wasLedgerActive = useRef(ledgerActive);
  useEffect(() => {
    const previous = wasLedgerActive.current;
    wasLedgerActive.current = ledgerActive;

    if (!previous || ledgerActive) return;

    const nodeId = state.selection.nodeId;
    if (nodeId === null) return;

    tokenRef.current += 1;
    setFocusRequest({ nodeId, token: tokenRef.current });
  }, [ledgerActive, state.selection.nodeId]);

  const focusNode = useCallback(
    (nodeId: string) => {
      revealOwners(nodeId);
      closeStory();
      setOverviewOpen(false);
      if (scope !== null && !scope.nodeIds.has(nodeId)) setSelectedScope(null);
      state.session.select(nodeId);
      tokenRef.current += 1;
      setFocusRequest({ nodeId, token: tokenRef.current });
    },
    [
      state.session,
      scope,
      closeStory,
      revealOwners,
      setOverviewOpen,
      setSelectedScope,
    ],
  );

  const resolveIssueTarget = useCallback(
    (issue: SensorIssue) => {
      const [id, attribute] = issue.targetNodeId?.split('#') ?? [];
      const node = id === undefined ? undefined : state.layout.nodeById.get(id);
      if (node !== undefined)
        return {
          kind: 'node' as const,
          id: node.nodeId,
          attributeName: node.entity.attributes?.some(
            ({ name }) => name === attribute,
          )
            ? attribute!
            : null,
        };
      const group = state.layout.contextGroups.find(
        (item) => item.contextId === (issue.contextRef ?? id),
      );
      const edge = state.layout.edges.find(
        (item) => item.relationshipId === id,
      );
      const ref = edge?.relationshipId ?? group?.contextId;
      return ref === undefined ? null : { kind: 'geometry' as const, id: ref };
    },
    [state.layout],
  );

  // Findings select modeled fields, but Context/edge targets only move the camera.
  const focusIssue = useCallback(
    (issue: SensorIssue) => {
      const target = resolveIssueTarget(issue);
      if (target === null) return;
      revealOwners(target.id);
      closeStory();
      setOverviewOpen(false);
      if (target.kind === 'node') {
        if (scope !== null && !scope.nodeIds.has(target.id))
          setSelectedScope(null);
        state.session.selectAttribute(target.id, target.attributeName);
        if (target.attributeName !== null && !ledgerActive) expandRightRail();
      } else {
        setSelectedScope(null);
        if (ledgerActive) state.session.clearSelection();
      }
      tokenRef.current += 1;
      setFocusRequest({ nodeId: target.id, token: tokenRef.current });
      if (ledgerActive) returnToGraph();
    },
    [
      closeStory,
      expandRightRail,
      ledgerActive,
      resolveIssueTarget,
      revealOwners,
      scope,
      state.session,
      setOverviewOpen,
      setSelectedScope,
      returnToGraph,
    ],
  );

  const requestZoom = useCallback(
    (direction: ZoomDirection) => {
      if (storyActive) return;
      tokenRef.current += 1;
      setZoomCommand({ direction, token: tokenRef.current });
    },
    [storyActive],
  );

  const revealOnGraph = useCallback(
    (nodeId: string) => {
      focusNode(nodeId);
      returnToGraph();
    },
    [focusNode, returnToGraph],
  );

  const openContextMap = () => {
    setZoomCommand(null);
    setOverviewOpen(true);
  };
  const closeContextMap = () => {
    // A fit below the map threshold should not immediately reopen the overview.
    if (canvasMemory.current && canvasMemory.current.zoom < 0.35)
      canvasMemory.current = { ...canvasMemory.current, zoom: 0.65 };
    setOverviewOpen(false);
    canvasStageRef.current?.focus();
  };
  const openMapContext = useCallback(
    (contextId: string, evidenceId?: string) => {
      revealOwners(contextId);
      setOverviewOpen(false);
      if (evidenceId) {
        state.session.select(evidenceId);
        tokenRef.current += 1;
        setFocusRequest({ nodeId: evidenceId, token: tokenRef.current });
      } else {
        state.session.clearSelection();
        setFocusRequest(null);
      }
      setSelectedScope(contextId);
      const context = state.graph.getEntity(contextId);
      setDetailContext(
        isContextEntity(context) && context.kind === 'domain'
          ? contextId
          : null,
      );
      canvasStageRef.current?.focus();
    },
    [
      state.graph,
      state.session,
      revealOwners,
      setOverviewOpen,
      setSelectedScope,
      setDetailContext,
      canvasStageRef,
    ],
  );
  return {
    changeScope,
    focusedContractId,
    foldContext,
    scope,
    focusNode,
    focusIssue,
    resolveIssueTarget,
    focusRequest,
    zoomCommand,
    setZoomCommand,
    requestZoom,
    openContextMap,
    closeContextMap,
    openMapContext,
    revealOnGraph,
    revealFromStory: revealOnGraph,
  };
};

export type CanvasNavigation = ReturnType<typeof useCanvasNavigation>;
