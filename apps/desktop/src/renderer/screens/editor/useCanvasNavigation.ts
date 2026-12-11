import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  applySimulationToFlowHighlight,
  computeContextScope,
  type FlowSimulationSnapshot,
  computeFlowHighlight,
  type ContextScope,
  type FlowHighlightResult,
} from '@evidence/canvas-interaction';
import {
  primaryNodeIdOf,
  selectedNodeIdsOf,
  type ModelSelection,
} from '@evidence/model-session';
import {
  resolveStorySteps,
  resolveJourney,
  type FlowScenarioTrace,
  splitSensorIssueTarget,
  type SensorIssue,
} from '@evidence/model-core';
import type { InquiryFocus } from '@evidence/desktop-contracts/agentIpc';
import { ownerContextOf, isContractContext } from '@evidence/schema';
import type {
  CanvasFocusRequest,
  ZoomDirection,
} from '@evidence/desktop-feature-canvas';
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
  localFlows: readonly FlowScenarioTrace[],
  currentFlows: readonly FlowScenarioTrace[],
) => {
  const {
    expandRightRail,
    ledgerActive,
    selectedScope,
    setSelectedScope,
    selectedFlowId,
    selectFlow,
    setShowStepProperties,
    activeFlowStep,
    selectFlowStep,
    previewFlowStep,
    setPreviewFlowStep,
    setContextCollapsed,
    workspaceView: { returnToGraph },
  } = surfaces;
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
  const resolvedFlow = useMemo(() => {
    const local = localFlows.find(({ flowId }) => flowId === selectedFlowId);
    if (!local) return null;
    const trace =
      currentFlows.find(
        ({ flowId, traceDigest }) =>
          flowId === local.flowId && traceDigest === local.traceDigest,
      ) ?? local;
    const story = state.document.stories.find((s) => s.id === selectedFlowId);
    if (story)
      return {
        story,
        trace,
        resolvedSteps: resolveStorySteps(state.document, story.id),
        localOnly: true,
      };
    if (trace.journey) {
      const journey = state.document.journeys.find(
        ({ id }) => id === selectedFlowId,
      );
      const root = state.document.stories.find(
        ({ id }) => id === journey?.rootStoryId,
      );
      if (journey && root)
        return {
          trace,
          story: { ...root, id: journey.id, title: journey.title },
          resolvedSteps: resolveJourney(state.document, journey.id).steps,
        };
    }
    if (trace.source !== 'structural') return null;
    const resolvedSteps = trace.steps.map((step) => ({
      ...step,
      id: step.stepId,
      workObjectRef: step.entityId,
      basedOn: [...step.basedOn],
      values: { ...step.values },
    }));
    return {
      trace,
      resolvedSteps,
      story: {
        type: 'story' as const,
        kind: trace.kind,
        id: trace.flowId,
        title: trace.flowTitle,
        primaryContextRef: trace.primaryContextRef ?? '',
        steps: resolvedSteps,
      },
    };
  }, [state.document, selectedFlowId, localFlows, currentFlows]);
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
  const stepCount = flowHighlight?.orderedSteps.at(-1)?.sequence ?? 0;
  useEffect(() => {
    if (activeFlowStep !== null && activeFlowStep > stepCount)
      selectFlowStep(
        resolvedFlow?.resolvedSteps.find(({ origin }) => origin === 'local')
          ?.sequence ?? null,
      );
    if (previewFlowStep !== null && previewFlowStep > stepCount)
      setPreviewFlowStep(null);
  }, [
    resolvedFlow,
    stepCount,
    activeFlowStep,
    previewFlowStep,
    selectFlowStep,
    setPreviewFlowStep,
  ]);
  const selectedContextScope = useMemo(
    () => computeContextScope(state.canvas.layout, selectedScope),
    [state.canvas.layout, selectedScope],
  );
  const scope = selectedContextScope;
  const changeScope = useCallback(
    (contextId: string | null) => {
      const next = computeContextScope(state.layout, contextId);
      if (excludesFlow(next, flowHighlight)) {
        const target = localFlows.find(
          ({ primaryContextRef }) => primaryContextRef === contextId,
        );
        if (target)
          selectFlow(
            target.flowId,
            target.steps.find(({ origin }) => origin === 'local')?.sequence ??
              null,
          );
      }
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
      localFlows,
      selectFlow,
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
    (nodeId: string, aboveAiDock = false, inspect = true) => {
      revealOwners(nodeId);
      if (scope !== null && !scope.nodeIds.has(nodeId)) setSelectedScope(null);
      state.session.select(nodeId);
      setShowStepProperties(inspect);
      if (selectedFlowId !== null) expandRightRail();
      tokenRef.current += 1;
      setFocusRequest({ nodeId, token: tokenRef.current, aboveAiDock });
    },
    [
      state.session,
      scope,
      selectedFlowId,
      expandRightRail,
      revealOwners,
      setSelectedScope,
      setShowStepProperties,
    ],
  );

  const focusEdge = useCallback(
    (edgeId: string, aboveAiDock = false) => {
      if (!state.graph.getRelationship(edgeId)) return;
      revealOwners(edgeId);
      if (scope !== null && !scope.edgeIds.has(edgeId)) setSelectedScope(null);
      state.session.selectEdge(edgeId);
      if (selectedFlowId !== null) expandRightRail();
      tokenRef.current += 1;
      setFocusRequest({ nodeId: edgeId, token: tokenRef.current, aboveAiDock });
    },
    [
      expandRightRail,
      revealOwners,
      scope,
      selectedFlowId,
      setSelectedScope,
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
      if (selectedFlowId !== null) expandRightRail();
      if (scope && outsideScope(session.getSelection(), scope))
        setSelectedScope(null);
      nodeIds.forEach(revealOwners);
      tokenRef.current += 1;
      setFocusRequest({ nodeIds, token: tokenRef.current, aboveAiDock: true });
    },
    [
      focusEdge,
      focusNode,
      expandRightRail,
      selectedFlowId,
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
      revealOwners(target.id);
      if (target.kind === 'node') {
        if (scope !== null && !scope.nodeIds.has(target.id))
          setSelectedScope(null);
        state.session.selectAttribute(target.id, target.attributeName);
        if (
          !ledgerActive &&
          (selectedFlowId !== null || target.attributeName !== null)
        )
          expandRightRail();
      } else {
        setSelectedScope(null);
        if (state.graph.getRelationship(target.id)) {
          state.session.selectEdge(target.id);
          if (selectedFlowId !== null && !ledgerActive) expandRightRail();
        } else if (ledgerActive) state.session.clearSelection();
      }
      tokenRef.current += 1;
      setFocusRequest({ nodeId: target.id, token: tokenRef.current });
      if (ledgerActive) returnToGraph();
    },
    [
      selectedFlowId,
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
    revealOnGraph,
  };
};

export type CanvasNavigation = ReturnType<typeof useCanvasNavigation>;
