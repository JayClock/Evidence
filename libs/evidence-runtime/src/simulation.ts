import { createDomainGraph, projectModelStories } from '@evidence/model-core';
import {
  buildDeterministicWhatIfTriggers,
  evaluateWhatIfTrigger,
} from '@evidence/fulfillment';
import type { DomainModelDocument } from '@evidence/schema';
import { storyReadinessFor } from './storyService.js';

export function projectFlow(
  root: string,
  model: DomainModelDocument,
  flowId: string,
) {
  const { selected } = projectModelStories(model, {
    preferredFlowId: flowId,
    readiness: storyReadinessFor(root, model),
  });
  if (!selected || selected.flow.flowId !== flowId)
    throw Error('FLOW_NOT_FOUND');
  return selected;
}
export function runJourney(
  root: string,
  model: DomainModelDocument,
  flowId: string,
) {
  const selected = projectFlow(root, model, flowId);
  if (!selected.flow.journey) throw Error('NOT_A_JOURNEY');
  return selected;
}
export function simulateStory(
  root: string,
  model: DomainModelDocument,
  flowId: string,
  stepRef: string,
  triggerId?: string,
) {
  const { flow } = projectFlow(root, model, flowId);
  const step = flow.steps.find((step) => step.ref === stepRef);
  if (!step) throw Error('STEP_NOT_FOUND');
  const graph = createDomainGraph(model);
  const triggers = buildDeterministicWhatIfTriggers(graph, flow, step);
  if (!triggerId) return { triggers };
  const trigger = triggers.find((t) => t.id === triggerId);
  if (!trigger) throw Error('TRIGGER_NOT_FOUND');
  return {
    triggers,
    evaluation: evaluateWhatIfTrigger(graph, flow, step, trigger),
  };
}
