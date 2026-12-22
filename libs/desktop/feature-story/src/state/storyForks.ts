import {
  directForksOf,
  resolveModeledBreachOutcomes,
  type DomainGraph,
  type FlowScenarioTrace,
  type FlowStepTrace,
} from '@evidence/model-core';
import {
  TERMINAL_REMEDY_LABELS,
  type EvidenceEntityAST,
} from '@evidence/schema';

export interface ModeledStoryOutcome {
  entity: EvidenceEntityAST;
  condition: string | undefined;
  disposition: string;
  fork: FlowScenarioTrace | undefined;
}

export interface StoryFork {
  flow: FlowScenarioTrace;
  step: FlowStepTrace;
}

/** A modeled remedy may predate its story or belong to another example of the same request. */
export function modeledStoryOutcomes(
  graph: DomainGraph,
  flows: readonly FlowScenarioTrace[],
  step: FlowStepTrace,
): ModeledStoryOutcome[] {
  return resolveModeledBreachOutcomes(graph, flows, step).map(
    ({ branch, entity, fork }) => {
      const disposition =
        branch.kind === 'terminal_escalation'
          ? `${TERMINAL_REMEDY_LABELS[branch.remedyKind]} · ${entity.label}`
          : [
              `补救请求《${entity.label}》`,
              ...branch.compensation.confirmations.map(
                ({ label }) => `确认凭据《${label}》`,
              ),
            ].join('，');
      return { entity, condition: branch.edge.notes, disposition, fork };
    },
  );
}

/** Attach each direct child to its parent's authored step, even for repeated work objects. */
export function storyForks(
  flows: readonly FlowScenarioTrace[],
  current: FlowScenarioTrace,
) {
  const forks = new Map<number, StoryFork[]>();
  const anchors = new Map(
    current.steps
      .filter((s) => s.origin === 'local')
      .map((s) => [s.stepId, s.sequence]),
  );
  const children = directForksOf(
    flows.map((flow) => ({
      id: flow.flowId,
      forkedFrom: flow.forkedFrom,
      flow,
    })),
    current.flowId,
  );
  for (const { flow, forkedFrom } of children) {
    const sequence = anchors.get(forkedFrom.stepId);
    const step = flow.steps.find((s) => s.origin === 'local');
    if (sequence !== undefined && step)
      forks.set(sequence, [...(forks.get(sequence) ?? []), { flow, step }]);
  }
  return forks;
}
