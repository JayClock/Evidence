import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  resolveCanvasIssueTarget,
  type FlowSimulationSnapshot,
  type ContextMembership,
} from '@evidence/canvas-interaction';
import {
  selectedNodeIdsOf,
  type ModelSelection,
} from '@evidence/model-session/view';
import type { FlowScenarioTrace, SensorIssue } from '@evidence/model-core';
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

const outsideScope = (selection: ModelSelection, scope: ContextMembership) =>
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
  const { semantics } = state;
  const revealOwners = useCallback(
    (ref: string) => {
      const edge = semantics.getRelationship(ref);
      for (const endpoint of edge ? [edge.sourceRef, edge.targetRef] : [ref]) {
        const owner = hiddenOwners.get(endpoint);
        if (owner) setContextCollapsed(owner, false);
      }
    },
    [semantics, hiddenOwners, setContextCollapsed],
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
  const flowHighlight = useFlowHighlight({
    graph: state.graph,
    canvas: state.canvas,
    selectedFlowId,
    localFlows,
    currentFlows,
    simulation,
  });
  const storyRange =
    rangeChoice?.flowId === selectedFlowId ? rangeChoice.range : 'story';
  const [focusRequest, setFocusRequest] = useState<CanvasFocusRequest | null>(
    null,
  );
  const [zoomCommand, setZoomCommand] = useState<{
    direction: ZoomDirection;
    token: number;
  } | null>(null);
  useEffect(() => {
    setRangeChoice(undefined);
    if (selectedFlowId) {
      setFocusRequest(null);
      setZoomCommand(null);
    }
  }, [selectedFlowId]);
  const stepCount = flowHighlight?.orderedSteps.at(-1)?.sequence ?? 0;
  useEffect(() => {
    if (previewFlowStep !== null && previewFlowStep > stepCount)
      setPreviewFlowStep(null);
  }, [stepCount, previewFlowStep, setPreviewFlowStep]);
  const { membership, scope, scopeFor } = useContextScope(
    state.graph,
    semantics,
    state.canvas,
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
    if (
      selectedScope !== null &&
      (membership === null || outsideScope(state.selection, membership))
    )
      setSelectedScope(null);
  }, [selectedScope, membership, state.selection, setSelectedScope]);
  const tokenRef = useRef(0);

  const focusNode = useCallback(
    (
      nodeId: string,
      aboveAiDock = false,
      focusElement = false,
      attributeName: string | null = null,
    ) => {
      setStoryRange('story');
      revealOwners(nodeId);
      if (
        membership &&
        !membership.nodeIds.has(nodeId) &&
        !membership.contextIds.has(nodeId)
      )
        setSelectedScope(null);
      state.session.selectAttribute(nodeId, attributeName);
      tokenRef.current += 1;
      setFocusRequest({
        nodeId,
        token: tokenRef.current,
        aboveAiDock,
        focusElement,
      });
    },
    [state.session, membership, revealOwners, setSelectedScope, setStoryRange],
  );

  const focusEdge = useCallback(
    (edgeId: string, aboveAiDock = false) => {
      if (!semantics.getRelationship(edgeId)) return;
      setStoryRange('story');
      revealOwners(edgeId);
      if (membership && !membership.edgeIds.has(edgeId)) setSelectedScope(null);
      state.session.selectEdge(edgeId);
      tokenRef.current += 1;
      setFocusRequest({ nodeId: edgeId, token: tokenRef.current, aboveAiDock });
    },
    [
      revealOwners,
      membership,
      setSelectedScope,
      setStoryRange,
      semantics,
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
      setStoryRange('story');
      const session = state.session;
      session.selectNodes(nodeIds);
      if (membership && outsideScope(session.getSelection(), membership))
        setSelectedScope(null);
      nodeIds.forEach(revealOwners);
      tokenRef.current += 1;
      setFocusRequest({ nodeIds, token: tokenRef.current, aboveAiDock: true });
    },
    [
      focusEdge,
      focusNode,
      setStoryRange,
      state.graph,
      state.session,
      membership,
      setSelectedScope,
      revealOwners,
    ],
  );

  const resolveIssueTarget = useCallback(
    (issue: SensorIssue) => resolveCanvasIssueTarget(semantics, issue),
    [semantics],
  );

  const focusIssue = useCallback(
    (issue: SensorIssue) => {
      const target = resolveIssueTarget(issue);
      if (target === null) return;
      if (target.kind !== 'node') setSelectedScope(null);
      if (target.kind === 'relationship') focusEdge(target.id);
      else focusNode(target.id, false, false, target.attributeName);
    },
    [resolveIssueTarget, focusEdge, focusNode, setSelectedScope],
  );

  const requestZoom = useCallback((direction: ZoomDirection) => {
    tokenRef.current += 1;
    setZoomCommand({ direction, token: tokenRef.current });
  }, []);

  const revealOnGraph = useCallback(
    (nodeId: string, attributeName: string | null = null) => {
      surfaces.exitStageView();
      surfaces.layout.openCompanionGraph();
      surfaces.setCameraFollowMode('manual');
      focusNode(nodeId, false, true, attributeName);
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
    locateChanges: (nodeIds: readonly string[]) => {
      setStoryRange('story');
      setSelectedScope(null);
      nodeIds.forEach(revealOwners);
      setFocusRequest({ nodeIds, token: ++tokenRef.current });
    },
    changeScope,
    focusedContractId,
    foldContext,
    scope,
    selectedScope: membership?.contextId ?? null,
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
