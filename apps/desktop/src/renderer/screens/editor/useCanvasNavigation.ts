import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  applySimulationToFlowHighlight,
  computeContextScope,
  type FlowSimulationSnapshot,
  computeFlowHighlight,
  type ContextScope,
  type FlowHighlightResult,
} from '@evidence-poc/evidence-canvas-interaction';
import {
  contextIdOf,
  primaryNodeIdOf,
  selectedNodeIdsOf,
  resolveStorySteps,
  type ModelSelection,
} from '@evidence-poc/evidence-model-core';
import type { SensorIssue } from '@evidence-poc/evidence-agent-sensors/browser';
import type { InquiryFocus } from '@evidence-poc/desktop-contracts/agentIpc';
import {
  isContextEntity,
  isContractContext,
} from '@evidence-poc/evidence-schema';
import type {
  CanvasFocusRequest,
  ZoomDirection,
} from '@evidence-poc/desktop-feature-canvas';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';

const excludesFlow = (
  scope: ContextScope | null,
  flow: FlowHighlightResult | null,
) =>
  scope &&
  flow &&
  ([...flow.nodeOverlays.keys()].some((id) => !scope.nodeIds.has(id)) ||
    [...flow.edgeOverlays.keys()].some((id) => !scope.edgeIds.has(id)));

const outsideScope = (selection: ModelSelection, scope: ContextScope) =>
  selection.kind === 'relationship'
    ? !scope.edgeIds.has(selection.edgeId)
    : selectedNodeIdsOf(selection).some(
        (id) => !scope.nodeIds.has(id) && !scope.contextIds.has(id),
      );

export const useCanvasNavigation = (
  state: EditorSessionState,
  surfaces: EditorSurfaces,
  simulation: FlowSimulationSnapshot,
) => {
  const {
    canvasStageRef,
    expandRightRail,
    ledgerActive,
    selectedScope,
    setSelectedScope,
    selectedFlowId,
    clearFlow,
    activeFlowStep,
    selectFlowStep,
    previewFlowStep,
    setPreviewFlowStep,
    setContextCollapsed,
    workspaceView: { returnToGraph },
    setStoryTab,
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
        if (!hiddenOwners.has(endpoint)) continue;
        const entity = state.graph.getEntity(endpoint);
        if (!entity) continue;
        const owner = isContextEntity(entity) ? entity.id : contextIdOf(entity);
        if (!owner) continue;
        for (const context of state.graph.contextPath(owner))
          setContextCollapsed(context.id, false);
      }
    },
    [state.graph, hiddenOwners, setContextCollapsed],
  );
  useEffect(() => {
    if (focusedContractId) setContextCollapsed(focusedContractId, false);
    if (state.selection.kind === 'relationship')
      revealOwners(state.selection.edgeId);
    else selectedNodeIdsOf(state.selection).forEach(revealOwners);
  }, [focusedContractId, state.selection, revealOwners, setContextCollapsed]);
  const foldContext = useCallback(
    (id: string, collapsed: boolean) => {
      if (collapsed && id === focusedContractId) return;
      const selection = state.session.getSelection();
      const inside = (ref: string) => {
        const entity = state.graph.getEntity(ref);
        const owner = entity && contextIdOf(entity);
        return (
          owner !== undefined &&
          state.graph.contextPath(owner).some((context) => context.id === id)
        );
      };
      if (collapsed && selection.kind === 'entities') {
        const remaining = selection.nodeIds.filter((ref) => !inside(ref));
        if (remaining.length !== selection.nodeIds.length)
          state.session.selectNodes(remaining, selection.primaryId);
      } else if (collapsed && selection.kind === 'relationship') {
        const edge = state.graph.getRelationship(selection.edgeId);
        if (edge && (inside(edge.sourceRef) || inside(edge.targetRef)))
          state.session.clearSelection();
      }
      setContextCollapsed(id, collapsed);
    },
    [focusedContractId, state.graph, state.session, setContextCollapsed],
  );
  const resolvedFlow = useMemo(() => {
    const story = state.document.stories.find((s) => s.id === selectedFlowId);
    if (!story || story.kind === 'negative') return null;
    // A draft edit can temporarily remove a parent or its fork anchor.
    try {
      return {
        story,
        resolvedSteps: resolveStorySteps(state.document, story.id),
      };
    } catch {
      return null;
    }
  }, [state.document, selectedFlowId]);
  const baseHighlight = useMemo(
    () =>
      resolvedFlow &&
      computeFlowHighlight({
        ...resolvedFlow,
        graph: state.graph,
        layout: state.canvas.layout,
        projection: state.canvas.projection,
      }),
    [resolvedFlow, state.graph, state.canvas.layout, state.canvas.projection],
  );
  const flowHighlight = useMemo(
    () =>
      baseHighlight &&
      applySimulationToFlowHighlight(baseHighlight, simulation),
    [baseHighlight, simulation],
  );
  const [focusRequest, setFocusRequest] = useState<CanvasFocusRequest | null>(
    null,
  );
  const [zoomCommand, setZoomCommand] = useState<{
    direction: ZoomDirection;
    token: number;
  } | null>(null);
  useEffect(() => {
    if (selectedFlowId) {
      setFocusRequest(null);
      setZoomCommand(null);
    }
  }, [selectedFlowId]);
  const stepCount = flowHighlight?.orderedSteps.length ?? 0;
  useEffect(() => {
    if (selectedFlowId && !resolvedFlow) clearFlow();
    else {
      if (activeFlowStep !== null && activeFlowStep > stepCount)
        selectFlowStep(null);
      if (previewFlowStep !== null && previewFlowStep > stepCount)
        setPreviewFlowStep(null);
    }
  }, [
    selectedFlowId,
    resolvedFlow,
    stepCount,
    activeFlowStep,
    previewFlowStep,
    clearFlow,
    selectFlowStep,
    setPreviewFlowStep,
  ]);
  const selectedContextScope = useMemo(
    () => computeContextScope(state.canvas.layout, selectedScope),
    [state.canvas.layout, selectedScope],
  );
  const scope = excludesFlow(selectedContextScope, flowHighlight)
    ? null
    : selectedContextScope;
  const changeScope = useCallback(
    (contextId: string | null) => {
      const next = computeContextScope(state.layout, contextId);
      if (excludesFlow(next, flowHighlight)) clearFlow();
      if (contextId) revealOwners(contextId);
      if (next && outsideScope(state.selection, next))
        state.session.clearSelection();
      setSelectedScope(next?.contextId ?? null);
    },
    [
      state.layout,
      state.selection,
      state.session,
      revealOwners,
      setSelectedScope,
      flowHighlight,
      clearFlow,
    ],
  );
  // Deletion/undo and selection from inspectors, sensors or MCP must never
  // leave the editor inspecting an invisible, non-interactive object.
  useEffect(() => {
    if (state.layoutError !== null) return;
    if (
      selectedScope !== null &&
      (scope === null || outsideScope(state.selection, scope))
    )
      setSelectedScope(null);
  }, [
    selectedScope,
    scope,
    state.selection,
    state.layoutError,
    setSelectedScope,
  ]);
  const tokenRef = useRef(0);

  // The table and the graph share one selection, so leaving the ledger lands on
  // the object that was being read instead of the fit-to-content corner.
  const wasLedgerActive = useRef(ledgerActive);
  useEffect(() => {
    const previous = wasLedgerActive.current;
    wasLedgerActive.current = ledgerActive;

    if (!previous || ledgerActive) return;

    if (selectedFlowId) return;
    const nodeId =
      state.selection.kind === 'relationship'
        ? state.selection.edgeId
        : primaryNodeIdOf(state.selection);
    if (nodeId === null) return;

    tokenRef.current += 1;
    setFocusRequest({ nodeId, token: tokenRef.current });
  }, [ledgerActive, state.selection, selectedFlowId]);

  const focusNode = useCallback(
    (nodeId: string, aboveAiDock = false) => {
      revealOwners(nodeId);
      if (selectedFlowId) setStoryTab('inspector');
      if (scope !== null && !scope.nodeIds.has(nodeId)) setSelectedScope(null);
      state.session.select(nodeId);
      tokenRef.current += 1;
      setFocusRequest({ nodeId, token: tokenRef.current, aboveAiDock });
    },
    [
      state.session,
      scope,
      selectedFlowId,
      setStoryTab,
      revealOwners,
      setSelectedScope,
    ],
  );

  const focusEdge = useCallback(
    (edgeId: string, aboveAiDock = false) => {
      if (!state.graph.getRelationship(edgeId)) return;
      revealOwners(edgeId);
      if (scope !== null && !scope.edgeIds.has(edgeId)) setSelectedScope(null);
      state.session.selectEdge(edgeId);
      tokenRef.current += 1;
      setFocusRequest({ nodeId: edgeId, token: tokenRef.current, aboveAiDock });
    },
    [revealOwners, scope, setSelectedScope, state.graph, state.session],
  );

  const focusInquiry = (focus: InquiryFocus) => {
    if (focus.kind === 'relationship') {
      focusEdge(focus.edgeId, true);
      return;
    }
    const nodeIds = focus.nodeIds.filter((id) => state.graph.getEntity(id));
    if (nodeIds.length === 0) return;
    if (nodeIds.length === 1) {
      focusNode(nodeIds[0], true);
      return;
    }
    const session = state.session;
    session.selectNodes(nodeIds);
    if (scope && outsideScope(session.getSelection(), scope))
      setSelectedScope(null);
    nodeIds.forEach(revealOwners);
    tokenRef.current += 1;
    setFocusRequest({ nodeIds, token: tokenRef.current, aboveAiDock: true });
  };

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

  // A real relationship can also be inspected when navigating from a finding.
  const focusIssue = useCallback(
    (issue: SensorIssue) => {
      const target = resolveIssueTarget(issue);
      if (target === null) return;
      revealOwners(target.id);
      if (selectedFlowId) setStoryTab('inspector');
      if (target.kind === 'node') {
        if (scope !== null && !scope.nodeIds.has(target.id))
          setSelectedScope(null);
        state.session.selectAttribute(target.id, target.attributeName);
        if (target.attributeName !== null && !ledgerActive) expandRightRail();
      } else {
        setSelectedScope(null);
        if (state.graph.getRelationship(target.id))
          state.session.selectEdge(target.id);
        else if (ledgerActive) state.session.clearSelection();
      }
      tokenRef.current += 1;
      setFocusRequest({ nodeId: target.id, token: tokenRef.current });
      if (ledgerActive) returnToGraph();
    },
    [
      selectedFlowId,
      setStoryTab,
      expandRightRail,
      ledgerActive,
      resolveIssueTarget,
      revealOwners,
      scope,
      state.graph,
      state.session,
      setSelectedScope,
      returnToGraph,
    ],
  );

  const requestZoom = useCallback((direction: ZoomDirection) => {
    tokenRef.current += 1;
    setZoomCommand({ direction, token: tokenRef.current });
  }, []);

  const revealOnGraph = useCallback(
    (nodeId: string) => {
      focusNode(nodeId);
      returnToGraph();
    },
    [focusNode, returnToGraph],
  );

  const focusContext = useCallback(
    (contextId: string) => {
      revealOwners(contextId);
      state.session.clearSelection();
      setFocusRequest(null);
      setSelectedScope(contextId);
      canvasStageRef.current?.focus();
    },
    [state.session, revealOwners, setSelectedScope, canvasStageRef],
  );
  return {
    flowHighlight,
    changeScope,
    focusedContractId,
    foldContext,
    scope,
    focusNode,
    focusEdge,
    focusInquiry,
    focusIssue,
    resolveIssueTarget,
    focusRequest,
    zoomCommand,
    requestZoom,
    focusContext,
    revealOnGraph,
  };
};

export type CanvasNavigation = ReturnType<typeof useCanvasNavigation>;
