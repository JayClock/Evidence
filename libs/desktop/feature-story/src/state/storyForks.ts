import {
  directForksOf,
  type DomainGraph,
  type FlowScenarioTrace,
  type FlowStepTrace,
} from '@evidence-poc/evidence-model-core';
import { TERMINAL_REMEDY_LABELS } from '@evidence-poc/evidence-schema';

export const stepRef = (step: FlowStepTrace) => step.ref;
export interface StoryFork {
  flow: FlowScenarioTrace;
  step: FlowStepTrace;
}

/** A modeled remedy may predate its story or belong to another example of the same request. */
export function modeledStoryOutcomes(
  graph: DomainGraph,
  flows: readonly FlowScenarioTrace[],
  step: FlowStepTrace,
) {
  return graph.breachOutcomesOf(step.entityId).map((branch) => {
    const entity =
      branch.kind === 'compensation_pair'
        ? branch.compensation.request
        : branch.handoff;
    const forks = flows.filter(
      ({ forkedFrom, steps }) =>
        forkedFrom &&
        steps.find((s) => s.origin === 'local')?.entityId === entity.id &&
        steps.some(
          (s) =>
            s.storyId === forkedFrom.storyId &&
            s.stepId === forkedFrom.stepId &&
            s.entityId === step.entityId,
        ),
    );
    const fork =
      forks.find(
        ({ forkedFrom }) =>
          forkedFrom?.storyId === step.storyId &&
          forkedFrom.stepId === step.stepId,
      ) ?? forks[0];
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
  });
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
