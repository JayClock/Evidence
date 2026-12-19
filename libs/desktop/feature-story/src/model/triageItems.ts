import { indexStoryReview, type FlowScenarioTrace } from '@evidence/model-core';
import type { DomainModelDocument } from '@evidence/schema';
import { disputeStepIn } from '../state/disputeStepIn';

export interface TriageItem {
  id: string;
  kind: 'assumption' | 'dispute';
  title: string;
  flowId: string;
  flowTitle: string;
  sequence: number;
  stepKey: string;
}

export function buildTriage(
  document: DomainModelDocument,
  flows: readonly FlowScenarioTrace[],
) {
  const reviewable = flows.map((flow) => ({
    ...flow,
    steps: flow.steps.filter(
      ({ origin }) => flow.journey || origin === 'local',
    ),
  }));
  const review = document.assumptions?.length
    ? indexStoryReview(document)
    : undefined;
  const inbox: TriageItem[] = [];
  const byFlow = new Map<string, TriageItem[]>();
  const seen = new Set<string>();
  function add(
    item: Pick<TriageItem, 'id' | 'kind' | 'title'>,
    owner: string | undefined,
    findStep: (
      steps: FlowScenarioTrace['steps'],
    ) => FlowScenarioTrace['steps'][number] | undefined,
  ) {
    const identity = JSON.stringify([item.kind, item.id]);
    if (seen.has(identity)) return;
    seen.add(identity);
    const targets = reviewable.flatMap(({ flowId, flowTitle, steps }) => {
      const step = findStep(steps);
      if (!step) return [];
      const target = {
        ...item,
        flowId,
        flowTitle,
        sequence: step.sequence,
        stepKey: step.ref,
      };
      const storyItems = byFlow.get(flowId) ?? [];
      storyItems.push(target);
      byFlow.set(flowId, storyItems);
      return [target];
    });
    const target = targets.find(({ flowId }) => flowId === owner) ?? targets[0];
    if (target) inbox.push(target);
  }
  for (const assumption of document.assumptions ?? []) {
    if (assumption.status !== 'ai_assumed') continue;
    add(
      { id: assumption.id, kind: 'assumption', title: assumption.summary },
      assumption.targetRefs[0]?.storyId,
      (steps) =>
        steps.find((step) =>
          review
            ?.ownAssumptions(step.storyId, step.stepId)
            .some(({ id }) => id === assumption.id),
        ),
    );
  }
  for (const dispute of document.disputes ?? []) {
    if (dispute.status === 'accepted') continue;
    add(
      { id: dispute.id, kind: 'dispute', title: dispute.title },
      (dispute.fieldTarget?.targetStepRef ?? dispute.evidenceChain[0]?.stepRef)
        ?.storyId,
      (steps) => disputeStepIn(steps, dispute),
    );
  }
  for (const items of byFlow.values())
    items.sort((a, b) => a.sequence - b.sequence);
  return { inbox, byFlow };
}

export function nextTriageItem(
  items: readonly TriageItem[],
  current?: { assumptionId?: string; disputeId?: string },
) {
  const index = items.findIndex(
    ({ kind, id }) =>
      id ===
      (kind === 'assumption' ? current?.assumptionId : current?.disputeId),
  );
  return items[index + 1] ?? items[0];
}
