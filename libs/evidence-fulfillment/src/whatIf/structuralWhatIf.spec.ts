import { expect, it } from 'vitest';
import { createDomainGraph, projectModelStories } from '@evidence/model-core';
import { createProcurementModel } from '@evidence/model-core/testing';
import { evaluateStructuralWhatIf } from './structuralWhatIf.js';
import {
  buildDeterministicWhatIfTriggers,
  evaluateWhatIfTrigger,
} from './whatIfTriggers.js';

it('computes a structural missing-confirmation hypothesis without asserting a clock or CEL verdict', () => {
  const model = createProcurementModel();
  model.stories = [];
  const graph = createDomainGraph(model);
  const pair = graph.fulfillmentPairs()[0]!;
  const flow = projectModelStories(model).flows.find((flow) =>
    flow.steps.some(({ entityId }) => entityId === pair.request.id),
  )!;
  const step = flow.steps.find(({ entityId }) => entityId === pair.request.id)!;
  const trigger = buildDeterministicWhatIfTriggers(graph, flow, step)[0]!;
  expect(trigger.mode).toBe('structural');
  const expected = evaluateStructuralWhatIf(
    graph,
    pair.request.id,
    'missing_confirmation',
  );
  expect(evaluateWhatIfTrigger(graph, flow, step, trigger)).toEqual(expected);
  expect(expected.blockedEntityIds).toEqual(
    expect.arrayContaining(pair.confirmations.map(({ id }) => id)),
  );
  expect(expected.ruleOutcomes).toEqual([]);
  expect(expected.structuralBreach).toBeUndefined();
  expect(expected.missingRemedy).toBeDefined();
  expect(model.stories).toEqual([]);
});
