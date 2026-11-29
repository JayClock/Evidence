import type { StoryScene } from '@evidence-poc/evidence-agent/browser';
import type { DomainGraph } from '@evidence-poc/evidence-model-core';
import type { StoryFork } from '../state/storyForks';

const COL_STEP = 260;
const FIRST_COL_X = 140;
const FIRST_ROW_Y = 48;
const UNASSIGNED = '__unassigned__';
export const STORY_ROW_HEIGHT = 64;
export const STORY_BRANCH_HEIGHT = 32;

export interface StoryActorColumn {
  readonly roleId: string;
  readonly roleLabel: string;
  readonly partyLabel?: string;
  readonly contextId: string | null;
  readonly contextLabel: string;
  readonly columnIndex: number;
  readonly centerX: number;
}

export interface StoryContextBand {
  readonly contextId: string | null;
  readonly label: string;
  readonly startCol: number;
  readonly endCol: number;
  readonly x: number;
  readonly width: number;
}

export interface StoryRowLayout {
  readonly scene: StoryScene;
  readonly rowIndex: number;
  readonly y: number;
  readonly actorCol: number;
  readonly targetCol: number;
  readonly selfLoop: boolean;
  readonly workObjectCenterX: number;
  readonly blocked: boolean;
  readonly forks: readonly StoryFork[];
}

export interface StoryRoleifyArc {
  readonly id: string;
  readonly fromStepIndex: number;
  readonly toStepIndex: number;
  readonly evidenceRoleLabel: string;
  readonly fromX: number;
  readonly fromY: number;
  readonly toX: number;
  readonly toY: number;
}

export interface DomainStoryLayout {
  readonly width: number;
  readonly height: number;
  readonly columns: readonly StoryActorColumn[];
  readonly contextBands: readonly StoryContextBand[];
  readonly rows: readonly StoryRowLayout[];
  readonly roleifyArcs: readonly StoryRoleifyArc[];
}

type Actor = StoryScene['activity']['actor'];
const roleIdOf = (role: Actor) => role.roleId || UNASSIGNED;

function actorColumns(graph: DomainGraph, scenes: readonly StoryScene[]) {
  const seen = new Set<string>();
  const groups = new Map<string | null, Actor[]>();
  for (const { activity } of scenes) {
    for (const role of [activity.actor, activity.recipient]) {
      if (!role || seen.has(roleIdOf(role))) continue;
      seen.add(roleIdOf(role));
      const entity = graph.getEntity(role.roleId);
      const contextId =
        entity && 'contextRef' in entity ? (entity.contextRef ?? null) : null;
      const group = groups.get(contextId);
      if (group) group.push(role);
      else groups.set(contextId, [role]);
    }
  }

  const columns: StoryActorColumn[] = [];
  const contextBands: StoryContextBand[] = [];
  for (const [contextId, roles] of groups) {
    const contextLabel = contextId
      ? (graph.getEntity(contextId)?.label ?? contextId)
      : '未指定上下文';
    const startCol = columns.length;
    for (const role of roles) {
      const parties = new Set<string>();
      for (const edge of graph.incoming(role.roleId)) {
        if (edge.kind !== 'plays_role') continue;
        const party = graph.getEntity(edge.sourceRef);
        if (party?.category === 'participant' && party.kind === 'party')
          parties.add(party.label);
      }
      const columnIndex = columns.length;
      columns.push({
        roleId: roleIdOf(role),
        roleLabel: role.roleLabel,
        ...(parties.size > 0 && { partyLabel: [...parties].join('、') }),
        contextId,
        contextLabel,
        columnIndex,
        centerX: FIRST_COL_X + columnIndex * COL_STEP,
      });
    }
    contextBands.push({
      contextId,
      label: contextLabel,
      startCol,
      endCol: columns.length - 1,
      x: FIRST_COL_X + startCol * COL_STEP - COL_STEP / 2,
      width: roles.length * COL_STEP,
    });
  }
  return { columns, contextBands };
}

function evidenceRoleArcs(graph: DomainGraph, rows: readonly StoryRowLayout[]) {
  const byEntity = new Map<string, StoryRowLayout[]>();
  for (const row of rows) {
    const id = row.scene.activity.workObject.entityId;
    const matches = byEntity.get(id);
    if (matches) matches.push(row);
    else byEntity.set(id, [row]);
  }

  const arcs: StoryRoleifyArc[] = [];
  for (const edge of graph.relationships()) {
    if (edge.kind !== 'plays_role') continue;
    const role = graph.getEntity(edge.targetRef);
    const providers = byEntity.get(edge.sourceRef);
    if (!providers || role?.category !== 'role' || role.kind !== 'evidence')
      continue;
    const consumerIds = new Set(
      graph
        .incoming(role.id)
        .filter((r) => r.kind === 'references')
        .map((r) => r.sourceRef),
    );
    for (const id of consumerIds) {
      for (const to of byEntity.get(id) ?? []) {
        // When the same document recurs, prefer the instance named by the story.
        const from =
          providers.findLast((row) =>
            to.scene.prerequisites.some(
              (p) => p.previousStepIndex === row.scene.stepIndex,
            ),
          ) ??
          providers.findLast((row) => row.rowIndex < to.rowIndex) ??
          providers[0]!;
        if (from === to) continue;
        arcs.push({
          id: `${edge.id}:${from.scene.stepIndex}:${to.scene.stepIndex}`,
          fromStepIndex: from.scene.stepIndex,
          toStepIndex: to.scene.stepIndex,
          evidenceRoleLabel: role.label,
          fromX: from.workObjectCenterX,
          fromY: from.y,
          toX: to.workObjectCenterX,
          toY: to.y,
        });
      }
    }
  }
  return arcs;
}

export function buildDomainStoryLayout({
  scenes,
  graph,
  forksByStep,
  blockedScenes,
  promotedStep,
}: {
  readonly scenes: readonly StoryScene[];
  readonly graph: DomainGraph;
  readonly forksByStep?: ReadonlyMap<number, readonly StoryFork[]>;
  readonly blockedScenes?: Pick<ReadonlySet<number>, 'has'>;
  readonly promotedStep?: number;
}): DomainStoryLayout {
  const { columns, contextBands } = actorColumns(graph, scenes);
  const byRole = new Map(columns.map((column) => [column.roleId, column]));
  let nextY = FIRST_ROW_Y;
  let width = columns.length
    ? FIRST_COL_X * 2 + (columns.length - 1) * COL_STEP
    : 0;
  const rows = scenes.map((scene, rowIndex): StoryRowLayout => {
    const { actor, recipient } = scene.activity;
    const from = byRole.get(roleIdOf(actor))!;
    const to = recipient ? byRole.get(roleIdOf(recipient))! : from;
    const selfLoop = from === to;
    const workObjectCenterX = selfLoop
      ? from.centerX + COL_STEP / 2
      : (from.centerX + to.centerX) / 2;
    if (selfLoop) width = Math.max(width, from.centerX + COL_STEP);
    const y = nextY;
    const forks = forksByStep?.get(scene.stepIndex) ?? [];
    // Branches occupy their own lines below the action, outside the numbered sequence.
    nextY +=
      STORY_ROW_HEIGHT +
      STORY_BRANCH_HEIGHT *
        (forks.length + Number(promotedStep === scene.stepIndex));
    return {
      scene,
      rowIndex,
      y,
      actorCol: from.columnIndex,
      targetCol: to.columnIndex,
      selfLoop,
      workObjectCenterX,
      blocked: blockedScenes?.has(scene.stepIndex) ?? false,
      forks,
    };
  });
  return {
    width,
    height: rows.length ? nextY - STORY_ROW_HEIGHT / 2 : 0,
    columns,
    contextBands,
    rows,
    roleifyArcs: evidenceRoleArcs(graph, rows),
  };
}
