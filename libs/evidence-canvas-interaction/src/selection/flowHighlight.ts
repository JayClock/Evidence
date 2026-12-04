import {
  businessStorySteps,
  resolveStoryFixtures,
  type FlowSegmentRole,
  type DomainGraph,
  type ResolvedStoryStep,
} from '@evidence-poc/evidence-model-core';
import {
  canonicalStepRef,
  isContractEntity,
  isStoryWorkObject,
  type DomainStoryAST,
  type RelationshipAST,
  type StoryForkAnchor,
  type StoryKind,
} from '@evidence-poc/evidence-schema';
import type { CollapsedContextProjection } from '../engine/collapseContextProjection.js';
import { boundsOfRects, type Rect } from '../geometry.js';
import type { DomainGraphLayout, LayoutEdge } from '../layout/types.js';

import {
  collectFlowParticipants,
  type FlowStepParticipant,
} from './flowParticipants.js';

export type FlowProgressState = 'completed' | 'active' | 'upcoming' | 'blocked';
type BusinessSegmentRole = Exclude<FlowSegmentRole, 'negative'>;
export type FlowParticipantRole =
  | 'actor'
  | 'recipient'
  | 'party'
  | 'flow_member';
export interface FlowForkChip {
  readonly flowId: string;
  readonly title: string;
  readonly step: number;
  readonly reason?: string;
}
export interface FlowActiveCallout {
  readonly sequence: number;
  readonly label: string;
  readonly workObjectNodeId: string;
  readonly workObjectLabel: string;
  readonly actorLabel: string;
  readonly actorParties: readonly string[];
  readonly recipientParties: readonly string[];
  readonly playedRoleLabels: readonly string[];
  readonly recipientLabel?: string;
  readonly action: string;
  /** The story projector can supply a localized sentence with its work object. */
  readonly actionPhrase?: string;
  readonly inherited: boolean;
  readonly breached: boolean;
  readonly blocked: boolean;
  readonly canExploreStep: boolean;
  readonly crossContract?: boolean;
  readonly deadline?: string;
  readonly collapsedActorContextId?: string;
  readonly forks: readonly FlowForkChip[];
}
export interface FlowSimulationSnapshot {
  readonly activeStep: number | null;
  readonly blockedScenes: ReadonlySet<number>;
  readonly breachedStep: number | null;
  readonly triggeredRuleCount: number;
  readonly forksByStep: ReadonlyMap<number, readonly FlowForkChip[]>;
  readonly activeStepMeta?: {
    readonly inherited: boolean;
    readonly canExploreStep: boolean;
    readonly canExploreRelatedStep?: boolean;
    readonly actionPhrase?: string;
    readonly deadline?: string;
  };
}

export interface FlowStepBadge {
  progressState?: FlowProgressState;
  sequence: number;
  label: string;
  stepId: string;
  storyId: string;
  activity: string;
  actorLabel: string;
  summary: string;
  asOf: string;
  role: BusinessSegmentRole;
}

export interface FlowEdgeOverlay {
  progressState?: FlowProgressState;
  participantLink?:
    | 'actor_link'
    | 'party_link'
    | 'roleify_link'
    | 'context_link';
  relationshipId: string;
  /** A repeated traversal can reverse direction on a later visit. */
  badges: readonly (FlowStepBadge & { reversed: boolean })[];
  role: BusinessSegmentRole;
  reversed: boolean;
  collapsedContextIds: readonly string[];
}

export interface FlowNodeOverlay {
  progressState?: FlowProgressState;
  participantRole?: FlowParticipantRole;
  breached?: boolean;
  forks?: readonly FlowForkChip[];
  nodeId: string;
  sequences: readonly number[];
  fallbackSequences: readonly number[];
  role: BusinessSegmentRole;
  isStart: boolean;
  isEnd: boolean;
  isForkPoint: boolean;
  forkSequence?: number;
}

export interface FlowHighlightResult {
  storyId: string;
  storyTitle: string;
  storyKind: Exclude<StoryKind, 'negative'>;
  forkedFrom?: StoryForkAnchor;
  actorNodeIds: ReadonlySet<string>;
  preconditions: readonly { ref: string; label: string; detail?: string }[];
  stepParticipants: ReadonlyMap<number, FlowStepParticipant>;
  activeCallout: FlowActiveCallout | null;
  nodeIds: ReadonlySet<string>;
  edgeIds: ReadonlySet<string>;
  contextIds: ReadonlySet<string>;
  nodeOverlays: ReadonlyMap<string, FlowNodeOverlay>;
  edgeOverlays: ReadonlyMap<string, FlowEdgeOverlay>;
  orderedSteps: readonly (FlowStepBadge & {
    workObjectLabel: string;
    inherited: boolean;
    breached?: boolean;
    workObjectRef: string;
    nodeId: string | null;
    collapsedContextId?: string;
  })[];
  bounds: Rect | null;
}

const priority: Record<BusinessSegmentRole, number> = {
  shared: 0,
  primary: 1,
  breach: 2,
};

interface Hop {
  edge: LayoutEdge;
  reversed: boolean;
  collapsedContextIds: string[];
}

const startOf = ({ edge, reversed }: Hop) =>
  reversed ? edge.targetRef : edge.sourceRef;
const endOf = ({ edge, reversed }: Hop) =>
  reversed ? edge.sourceRef : edge.targetRef;

/** Suffixes distinguish parallel dependency paths arriving at the same numbered step. */
function pathSuffix(index: number): string {
  let label = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    label = String.fromCharCode(97 + ((n - 1) % 26)) + label;
  }
  return label;
}

/** Match authored endpoints before projecting their route. Two consumers can have different
 * placeholders for the same contract, and an aggregate may represent unrelated work objects. */
function routeFinder(
  graph: DomainGraph,
  layout: DomainGraphLayout,
  projection?: CollapsedContextProjection,
) {
  const owners = projection?.hiddenOwners;
  const visibleEdges = new Map(
    layout.edges
      .filter(
        (edge) =>
          layout.nodeById.has(edge.sourceRef) &&
          layout.nodeById.has(edge.targetRef),
      )
      .map((edge) => [edge.relationshipId, edge]),
  );
  for (const [id, origins] of projection?.edgeOrigins ?? []) {
    const edge = visibleEdges.get(id);
    if (edge)
      for (const original of origins.relationshipIds)
        visibleEdges.set(original, edge);
  }
  const neighbours = (id: string) =>
    [
      ...graph
        .outgoing(id)
        .map((rel) => ({ rel, to: rel.targetRef, reversed: false })),
      ...graph
        .incoming(id)
        .map((rel) => ({ rel, to: rel.sourceRef, reversed: true })),
    ].filter(
      ({ rel, to }) =>
        visibleEdges.has(rel.id) ||
        (owners?.has(id) && owners.get(id) === owners.get(to)),
    );

  const visibleHop = ({
    rel,
    reversed,
  }: {
    rel: RelationshipAST;
    reversed: boolean;
  }): Hop[] => {
    const edge = visibleEdges.get(rel.id);
    if (!edge) return [];
    const collapsedContextIds = [rel.sourceRef, rel.targetRef].flatMap((id) => {
      const owner = owners?.get(id);
      return owner ? [owner] : [];
    });
    return [{ edge, reversed, collapsedContextIds }];
  };

  return (from: string, to: string, role: BusinessSegmentRole): Hop[] => {
    if (
      from === to ||
      (owners?.has(from) && owners.get(from) === owners.get(to))
    )
      return [];
    const starts = neighbours(from);
    const direct = starts.filter((hop) => hop.to === to);
    const references = direct.filter((hop) => hop.rel.kind === 'references');
    const preferred =
      references.find(({ rel }) =>
        role === 'breach'
          ? rel.flowKind && rel.flowKind !== 'primary'
          : (rel.flowKind ?? 'primary') === 'primary',
      ) ??
      references[0] ??
      direct[0];
    if (preferred) return visibleHop(preferred);
    for (const first of starts) {
      const via = graph.getEntity(first.to);
      if (
        !isContractEntity(via) &&
        !(via?.category === 'role' && via.kind === 'evidence')
      )
        continue;
      for (const last of neighbours(first.to)) {
        if (last.to !== to) continue;
        const path = [...visibleHop(first), ...visibleHop(last)];
        // The same hidden socket can be represented by different cards in two consumers.
        if (
          path.length === 1 ||
          (path.length === 2 && endOf(path[0]!) === startOf(path[1]!))
        )
          return path;
      }
    }
    return [];
  };
}

export function computeFlowHighlight({
  graph,
  layout,
  projection,
  story,
  resolvedSteps,
}: {
  graph: DomainGraph;
  layout: DomainGraphLayout;
  projection?: CollapsedContextProjection;
  story: DomainStoryAST;
  resolvedSteps: readonly ResolvedStoryStep[];
}): FlowHighlightResult | null {
  if (story.kind === 'negative') return null;
  const visibleSteps = businessStorySteps(
    resolvedSteps.filter(({ workObjectRef }) => {
      const entity = graph.getEntity(workObjectRef);
      return entity === undefined || isStoryWorkObject(entity);
    }),
    graph.document.stories,
  );
  // A caller can supply authored steps against a graph that predates the story.
  const fixtureModel = graph.document.stories.some(({ id }) => id === story.id)
    ? graph.document
    : { ...graph.document, stories: [{ ...story, forkedFrom: undefined }] };
  const fixtures = resolveStoryFixtures(fixtureModel, story.id);
  const findRoute = routeFinder(graph, layout, projection);
  const steps = visibleSteps.map((step) => {
    const actorLabel = graph.getEntity(step.actorRef)?.label ?? step.actorRef;
    const objectLabel =
      graph.getEntity(step.workObjectRef)?.label ?? step.workObjectRef;
    return {
      source: step,
      objectLabel,
      owner: projection?.hiddenOwners.get(step.workObjectRef),
      nodes: new Set<string>(),
      badge: {
        sequence: step.sequence,
        label: String(step.sequence),
        stepId: step.id,
        storyId: step.storyId,
        activity: step.activity,
        actorLabel,
        summary: `${actorLabel} · ${step.activity}《${objectLabel}》`,
        asOf: step.asOf,
        role: step.inherited
          ? 'shared'
          : story.kind === 'breach_branch'
            ? 'breach'
            : 'primary',
      } satisfies FlowStepBadge,
    };
  });
  const byRef = new Map(steps.map((step) => [step.source.ref, step]));
  const arrivals = new Map<number, Hop>();
  const departures = new Map<number, Hop>();
  const visits = new Map<
    string,
    {
      bySequence: Map<number, FlowEdgeOverlay['badges'][number]>;
      owners: Set<string>;
    }
  >();
  const nodes = new Map<
    string,
    FlowNodeOverlay & { sequences: number[]; fallbackSequences: number[] }
  >();
  function visitNode(id: string, badge: FlowStepBadge, numbered = true) {
    let node = nodes.get(id);
    if (!node) {
      node = {
        nodeId: id,
        sequences: [],
        fallbackSequences: [],
        role: badge.role,
        isStart: false,
        isEnd: false,
        isForkPoint: false,
      };
      nodes.set(id, node);
    }
    if (numbered && !node.sequences.includes(badge.sequence))
      node.sequences.push(badge.sequence);
    if (priority[badge.role] > priority[node.role]) node.role = badge.role;
    return node;
  }
  function visitEdge(hop: Hop, badge: FlowStepBadge) {
    const id = hop.edge.relationshipId;
    let visitsOnEdge = visits.get(id);
    if (!visitsOnEdge) {
      visitsOnEdge = { bySequence: new Map(), owners: new Set() };
      visits.set(id, visitsOnEdge);
    }
    for (const owner of hop.collapsedContextIds) visitsOnEdge.owners.add(owner);
    const existing = visitsOnEdge.bySequence.get(badge.sequence);
    // Multiple dependencies can share the last hop. It carries the whole step.
    const label =
      existing && existing.label !== badge.label
        ? String(badge.sequence)
        : badge.label;
    if (!existing)
      visitsOnEdge.bySequence.set(badge.sequence, {
        ...badge,
        label,
        reversed: hop.reversed,
      });
    else existing.label = label;
  }

  for (const [index, step] of steps.entries()) {
    const { source, badge } = step;
    const predecessors = source.basedOn.length
      ? source.basedOn.map((ref) =>
          byRef.get(canonicalStepRef(source.storyId, ref)),
        )
      : [steps[index - 1]];
    const paths = predecessors.flatMap((previous) => {
      if (!previous || previous.badge.sequence >= badge.sequence) return [];
      const path = findRoute(
        previous.source.workObjectRef,
        source.workObjectRef,
        badge.role,
      );
      return path.length ? [{ previous, path }] : [];
    });
    for (const [i, { previous, path }] of paths.entries()) {
      const first = path[0]!;
      const last = path.at(-1)!;
      const routeBadge =
        paths.length > 1
          ? { ...badge, label: badge.label + pathSuffix(i) }
          : badge;
      previous.nodes.add(startOf(first));
      step.nodes.add(endOf(last));
      departures.set(previous.badge.sequence, first);
      arrivals.set(badge.sequence, last);
      for (const hop of path) {
        visitEdge(hop, routeBadge);
        if (hop !== last) {
          const via = graph.getEntity(endOf(hop));
          visitNode(
            endOf(hop),
            badge,
            !(via?.category === 'role' && via.kind === 'evidence'),
          );
        }
      }
    }
  }

  const placeholders = new Map<string, string>();
  for (const [id, contexts] of projection?.placeholders ?? [])
    for (const { contextId } of contexts)
      if (layout.nodeById.has(id) && !placeholders.has(contextId))
        placeholders.set(contextId, id);

  // An uninterrupted visit inside a folded contract shares its entry badge. A story
  // beginning inside the fold uses its exit, or the card alone if it never crosses.
  const onEdge = new Set(arrivals.keys());
  for (let start = 0; start < steps.length; ) {
    const owner = steps[start]!.owner;
    if (!owner) {
      start++;
      continue;
    }
    let end = start + 1;
    while (end < steps.length && steps[end]!.owner === owner) end++;
    const run = steps.slice(start, end);
    const boundary = run.find(
      (s) => arrivals.has(s.badge.sequence) || departures.has(s.badge.sequence),
    );
    let entry = boundary && arrivals.get(boundary.badge.sequence);
    const exit = boundary && departures.get(boundary.badge.sequence);
    for (const { badge, nodes: targets } of run) {
      entry = arrivals.get(badge.sequence) ?? entry;
      const carrier = entry ?? exit;
      const placeholder = entry
        ? endOf(entry)
        : exit
          ? startOf(exit)
          : placeholders.get(owner);
      if (!targets.size && placeholder) targets.add(placeholder);
      if (carrier && !onEdge.has(badge.sequence)) {
        visitEdge(carrier, badge);
        onEdge.add(badge.sequence);
      }
    }
    start = end;
  }

  const orderedSteps = steps.map(
    ({ source, objectLabel, nodes: targets, badge, owner }, index) => {
      if (layout.nodeById.has(source.workObjectRef))
        targets.add(source.workObjectRef);
      for (const id of targets) {
        const node = visitNode(id, badge);
        if (!onEdge.has(badge.sequence))
          node.fallbackSequences.push(badge.sequence);
        if (index === 0) node.isStart = true;
        if (index === steps.length - 1) node.isEnd = true;
        if (
          story.forkedFrom?.storyId === source.storyId &&
          story.forkedFrom.stepId === source.id
        ) {
          node.isForkPoint = true;
          node.forkSequence = badge.sequence;
        }
      }
      return {
        ...badge,
        workObjectRef: source.workObjectRef,
        workObjectLabel: objectLabel,
        inherited: source.inherited,
        nodeId: targets.values().next().value ?? null,
        collapsedContextId: owner,
      };
    },
  );

  const edges = new Map<string, FlowEdgeOverlay>();
  const boxes: Rect[] = [];
  for (const [id, { bySequence, owners }] of visits) {
    const badges = [...bySequence.values()].sort(
      (a, b) => a.sequence - b.sequence,
    );
    const dominant = badges.reduce((best, next) =>
      priority[next.role] > priority[best.role] ? next : best,
    );
    edges.set(id, {
      relationshipId: id,
      badges,
      role: dominant.role,
      reversed: dominant.reversed,
      collapsedContextIds: [...owners],
    });
    for (const { x, y } of layout.edgeById.get(id)!.points)
      boxes.push({ x, y, width: 0, height: 0 });
  }
  const contextIds = new Set<string>();
  const includeOwner = (id: string) => {
    const owner = layout.nodeById.get(id)?.contextId;
    if (owner) contextIds.add(owner);
  };
  for (const node of nodes.values()) {
    node.sequences.sort((a, b) => a - b);
    boxes.push(layout.nodeById.get(node.nodeId)!.worldBox);
    includeOwner(node.nodeId);
  }
  const { contextNodeIds, contextLinkEdgeIds, ...participants } =
    collectFlowParticipants(graph, layout, visibleSteps, fixtures, projection);
  for (const id of contextNodeIds) {
    if (!nodes.has(id))
      nodes.set(id, {
        nodeId: id,
        sequences: [],
        fallbackSequences: [],
        role: 'primary',
        participantRole: 'flow_member',
        isStart: false,
        isEnd: false,
        isForkPoint: false,
      });
    includeOwner(id);
  }
  for (const id of contextLinkEdgeIds)
    if (!edges.has(id))
      edges.set(id, {
        relationshipId: id,
        badges: [],
        role: 'primary',
        reversed: false,
        collapsedContextIds: [],
        participantLink: 'context_link',
      });
  for (const id of participants.actorNodeIds) includeOwner(id);
  return {
    ...participants,
    preconditions: fixtures.map(({ ref, values, workObjectRef }) => {
      const detail = [
        values.title,
        values.display_name,
        values.name,
        values.address,
        values.id,
      ].find(
        (value): value is string =>
          typeof value === 'string' && value.length > 0,
      );
      return {
        ref,
        label: graph.getEntity(workObjectRef)?.label ?? workObjectRef,
        detail,
      };
    }),
    activeCallout: null,
    storyId: story.id,
    storyTitle: story.title,
    storyKind: story.kind,
    forkedFrom: story.forkedFrom,
    nodeIds: new Set(nodes.keys()),
    edgeIds: new Set(edges.keys()),
    contextIds,
    nodeOverlays: nodes,
    edgeOverlays: edges,
    orderedSteps,
    bounds: boundsOfRects(boxes),
  };
}

/** Project a runtime snapshot without adding participant visits to the numbered route. */
export function applySimulationToFlowHighlight(
  base: FlowHighlightResult,
  simulation: FlowSimulationSnapshot,
): FlowHighlightResult {
  const { activeStep, blockedScenes, forksByStep, activeStepMeta } = simulation;
  const stateOf = (sequence: number): FlowProgressState | undefined => {
    if (activeStep === null) return undefined;
    if (blockedScenes.has(sequence)) return 'blocked';
    if (sequence === activeStep) return 'active';
    return sequence < activeStep ? 'completed' : 'upcoming';
  };
  // Shared geometry remains visible when a later, exclusive visit is frozen.
  const progressOf = (sequences: readonly number[]) => {
    const states = sequences.map(stateOf);
    return (['active', 'completed', 'upcoming', 'blocked'] as const).find(
      (state) => states.includes(state),
    );
  };
  const breached = (sequence: number) =>
    sequence === simulation.breachedStep ||
    (sequence === activeStep && simulation.triggeredRuleCount > 0);
  const orderedSteps = base.orderedSteps.map((step) => ({
    ...step,
    progressState: stateOf(step.sequence),
    breached: breached(step.sequence),
  }));
  const nodes = new Map<string, FlowNodeOverlay>();
  for (const [id, node] of base.nodeOverlays) {
    const forks = node.sequences.flatMap((sequence) =>
      base.orderedSteps[sequence - 1]?.nodeId === id
        ? (forksByStep.get(sequence) ?? [])
        : [],
    );
    nodes.set(id, {
      ...node,
      progressState: progressOf(node.sequences),
      breached: node.sequences.some(breached),
      forks,
    });
  }
  const edges = new Map<string, FlowEdgeOverlay>();
  for (const [id, edge] of base.edgeOverlays)
    edges.set(id, {
      ...edge,
      badges: edge.badges.map((badge) => ({
        ...badge,
        progressState: stateOf(badge.sequence),
      })),
      progressState: progressOf(edge.badges.map((b) => b.sequence)),
    });
  const step = orderedSteps.find((s) => s.sequence === activeStep);
  const participant = step && base.stepParticipants.get(step.sequence);
  const markRole = (
    id: string | undefined,
    participantRole: FlowParticipantRole,
  ) => {
    if (!id) return;
    const node = nodes.get(id) ?? {
      nodeId: id,
      sequences: [],
      fallbackSequences: [],
      role: 'primary',
      isStart: false,
      isEnd: false,
      isForkPoint: false,
    };
    nodes.set(id, { ...node, participantRole });
  };
  for (const id of base.actorNodeIds) markRole(id, 'flow_member');
  let activeCallout: FlowActiveCallout | null = null;
  if (step && participant) {
    for (const id of participant.playedRoleNodeIds) markRole(id, 'flow_member');
    for (const id of participant.partyNodeIds) markRole(id, 'party');
    markRole(participant.recipientNodeId, 'recipient');
    markRole(participant.actorNodeId, 'actor');
    const markLink = (
      id: string,
      participantLink: FlowEdgeOverlay['participantLink'],
    ) => {
      const edge = edges.get(id) ?? {
        relationshipId: id,
        badges: [],
        role: step.role,
        reversed: false,
        collapsedContextIds: [],
      };
      edges.set(id, { ...edge, participantLink });
    };
    for (const id of participant.linkEdgeIds)
      markLink(
        id,
        participant.partyLinkEdgeIds.includes(id) ? 'party_link' : 'actor_link',
      );
    for (const id of participant.roleifyEdgeIds) markLink(id, 'roleify_link');
    activeCallout = {
      sequence: step.sequence,
      label: step.label,
      workObjectNodeId: step.nodeId ?? step.workObjectRef,
      workObjectLabel: step.workObjectLabel,
      actorLabel: participant.actorLabel,
      actorParties: participant.actorParties,
      recipientParties: participant.recipientParties,
      playedRoleLabels: participant.playedRoleLabels,
      recipientLabel: participant.recipientLabel,
      action: step.activity,
      actionPhrase: activeStepMeta?.actionPhrase,
      inherited: activeStepMeta?.inherited ?? step.inherited,
      breached: step.breached,
      blocked: blockedScenes.has(step.sequence),
      canExploreStep:
        !blockedScenes.has(step.sequence) &&
        (!!activeStepMeta?.canExploreStep ||
          (participant.roleifyEdgeIds.length > 0 &&
            !!activeStepMeta?.canExploreRelatedStep)),
      crossContract: participant.roleifyEdgeIds.length > 0,
      deadline: activeStepMeta?.deadline,
      collapsedActorContextId: participant.collapsedActorContextId,
      forks: forksByStep.get(step.sequence) ?? [],
    };
  }
  return {
    ...base,
    orderedSteps,
    nodeOverlays: nodes,
    edgeOverlays: edges,
    activeCallout,
  };
}
