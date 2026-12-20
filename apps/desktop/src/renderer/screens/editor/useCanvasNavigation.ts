import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type FlowSimulationSnapshot,
  type ContextScope,
} from '@evidence/canvas-interaction';
import {
  selectedNodeIdsOf,
  type ModelSelection,
} from '@evidence/model-session/view';
import {
  type FlowScenarioTrace,
  splitSensorIssueTarget,
  type SensorIssue,
} from '@evidence/model-core';
import type { InquiryFocus } from '@evidence/desktop-contracts/agentIpc';
import { ownerContextOf, isContractContext } from '@evidence/schema';
import {
  useFlowHighlight,
  useContextScope,
  type CanvasFocusRequest,
  type ZoomDirection,
} from '@evidence/desktop-feature-canvas';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { CompanionGraphRange } from './CompanionGraphPane';
import type { EditorSurfaces } from './useEditorSurfaces';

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
  localFlows: readonly FlowScenarioTrace[],
  currentFlows: readonly FlowScenarioTrace[],
) => {
  const {
    selectedScope,
    setSelectedScope,
    selectedFlowId,
    activeFlowStep,
    selectFlowStep,
    previewFlowStep,
    setPreviewFlowStep,
    setContextCollapsed,
    closeDelivery,
    closeGlossary,
  } = surfaces;
  const [rangeChoice, setRangeChoice] = useState<{
    flowId: string | null;
    range: CompanionGraphRange;
  }>();
  const setStoryRange = useCallback(
    (range: CompanionGraphRange) =>
      setRangeChoice({ flowId: selectedFlowId, range }),
    [selectedFlowId],
  );
  const focusedContractId = useMemo(() => {
    if (
      selectedScope &&
      isContractContext(state.graph.getEntity(selectedScope))
    )
      return selectedScope;
    return (
      state.document.manifest.entryContextRefs.find((id) =>
        isContractContext(state.graph.getEntity(id)),
      ) ?? state.graph.entities().find(isContractContext)?.id
    );
  }, [selectedScope, state.graph, state.document.manifest.entryContextRefs]);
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
        return entity !== undefined && ownerContextOf(entity) === id;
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
  const { flowHighlight, firstLocalStep } = useFlowHighlight({
    graph: state.graph,
    canvas: state.canvas,
    selectedFlowId,
    localFlows,
    currentFlows,
    simulation,
  });
  const storyRange =
    rangeChoice?.flowId === selectedFlowId
      ? rangeChoice.range
      : !selectedScope && flowHighlight && flowHighlight.source !== 'structural'
        ? 'step'
        : 'story';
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
  const stepCount = flowHighlight?.orderedSteps.at(-1)?.sequence ?? 0;
  useEffect(() => {
    if (activeFlowStep !== null && activeFlowStep > stepCount)
      selectFlowStep(firstLocalStep);
    if (previewFlowStep !== null && previewFlowStep > stepCount)
      setPreviewFlowStep(null);
  }, [
    firstLocalStep,
    stepCount,
    activeFlowStep,
    previewFlowStep,
    selectFlowStep,
    setPreviewFlowStep,
  ]);
  const { scope, scopeFor } = useContextScope(
    state.canvas.layout,
    state.layout,
    selectedScope,
  );
  const changeScope = useCallback(
    (contextId: string | null) => {
      const next = scopeFor(contextId);
      setStoryRange('story');
      if (contextId) revealOwners(contextId);
      if (next && outsideScope(state.selection, next))
        state.session.clearSelection();
      setSelectedScope(next?.contextId ?? null);
    },
    [
      scopeFor,
      state.selection,
      state.session,
      revealOwners,
      setSelectedScope,
      setStoryRange,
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

  const focusNode = useCallback(
    (nodeId: string, aboveAiDock = false, focusElement = false) => {
      setStoryRange('story');
      revealOwners(nodeId);
      if (scope !== null && !scope.nodeIds.has(nodeId)) setSelectedScope(null);
      state.session.select(nodeId);
      tokenRef.current += 1;
      setFocusRequest({
        nodeId,
        token: tokenRef.current,
        aboveAiDock,
        focusElement,
      });
    },
    [state.session, scope, revealOwners, setSelectedScope, setStoryRange],
  );

  const focusEdge = useCallback(
    (edgeId: string, aboveAiDock = false) => {
      if (!state.graph.getRelationship(edgeId)) return;
      setStoryRange('story');
      revealOwners(edgeId);
      if (scope !== null && !scope.edgeIds.has(edgeId)) setSelectedScope(null);
      state.session.selectEdge(edgeId);
      tokenRef.current += 1;
      setFocusRequest({ nodeId: edgeId, token: tokenRef.current, aboveAiDock });
    },
    [
      revealOwners,
      scope,
      setSelectedScope,
      setStoryRange,
      state.graph,
      state.session,
    ],
  );

  const focusInquiry = useCallback(
    (focus: InquiryFocus) => {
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
    },
    [
      focusEdge,
      focusNode,
      state.graph,
      state.session,
      scope,
      setSelectedScope,
      revealOwners,
    ],
  );

  const resolveIssueTarget = useCallback(
    (issue: SensorIssue) => {
      const [id, attribute] = splitSensorIssueTarget(issue);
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
      setStoryRange('story');
      revealOwners(target.id);
      if (target.kind === 'node') {
        if (scope !== null && !scope.nodeIds.has(target.id))
          setSelectedScope(null);
        state.session.selectAttribute(target.id, target.attributeName);
      } else {
        setSelectedScope(null);
        if (state.graph.getRelationship(target.id))
          state.session.selectEdge(target.id);
      }
      tokenRef.current += 1;
      setFocusRequest({ nodeId: target.id, token: tokenRef.current });
    },
    [
      resolveIssueTarget,
      revealOwners,
      scope,
      state.graph,
      state.session,
      setSelectedScope,
    ],
  );

  const requestZoom = useCallback((direction: ZoomDirection) => {
    tokenRef.current += 1;
    setZoomCommand({ direction, token: tokenRef.current });
  }, []);

  const revealOnGraph = useCallback(
    (nodeId: string) => {
      surfaces.exitStageView();
      surfaces.layout.openCompanionGraph();
      surfaces.setCameraFollowMode('manual');
      focusNode(nodeId, false, true);
      closeGlossary();
      closeDelivery();
    },
    [
      focusNode,
      closeGlossary,
      closeDelivery,
      surfaces.exitStageView,
      surfaces.setCameraFollowMode,
      surfaces.layout.openCompanionGraph,
    ],
  );

  return {
    flowHighlight,
    storyRange,
    changeStoryRange: (range: CompanionGraphRange) => {
      setStoryRange(range);
      setSelectedScope(null);
    },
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
    revealOnGraph,
  };
};

export type CanvasNavigation = ReturnType<typeof useCanvasNavigation>;
