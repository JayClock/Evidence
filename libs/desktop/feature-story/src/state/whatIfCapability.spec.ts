import { describe, expect, it } from 'vitest';
import {
  type DomainGraph,
  type FlowStepTrace,
  createDomainGraph,
  resolveStoryTraces,
} from '@evidence/model-core';
import {
  buildDeterministicWhatIfTriggers,
  evaluateWhatIfTrigger,
  type WhatIfTraceInput,
} from '@evidence/fulfillment';
import { isFulfillmentRequest } from '@evidence/schema';
import { createDesktopFixture } from '@evidence/desktop-testing';
import {
  createDesktopStoryFixture,
  storyFlow,
} from '@evidence/desktop-testing/story';
import { type WhatIfCapability, hasWhatIfBreach } from './whatIfCapability';

const baseFlow = storyFlow();
const { steps } = baseFlow;

describe('What-If capability', () => {
  it('offers deterministic cards on a request backed by a registered inventory', () => {
    const model = createDesktopStoryFixture({ withFixture: true });
    const [contract, request] = model.stories[0]!.steps;
    contract!.basedOn = ['inventory'];
    request!.values.expired_at = '2026-11-12T08:00:00Z';
    const [flow] = resolveStoryTraces(model);
    expect(
      evaluateWhatIfCapability(
        createDomainGraph(model),
        flow!,
        flow!.steps[1]!,
      ),
    ).toMatchObject({
      status: 'eligible',
      triggers: [
        { category: 'missing_confirmation' },
        { category: 'late_confirmation' },
      ],
    });
  });

  it('offers the request and its concrete overdue trigger when only the receipt is bound', () => {
    const model = createDesktopFixture();
    const [contract, request, confirmation] = steps;
    const current = {
      ...request!,
      values: { expired_at: '2026-11-12T08:00:00+08:00' },
    };
    const flow = { ...baseFlow, steps: [contract!, current, confirmation!] };
    model.entities.find(isFulfillmentRequest)!.fulfillmentAction =
      '验收交付成果';
    const rule = model.rules[0]!;
    rule.bindings = {
      receipts: { ref: confirmation!.entityId, cardinality: 'many' },
    };
    rule.expression = 'receipts.exists(r, has(r.confirmed_at))';
    const graph = createDomainGraph(model);
    expect(evaluateWhatIfCapability(graph, flow, contract!)).toEqual({
      status: 'not_applicable',
    });
    expect(evaluateWhatIfCapability(graph, flow, current)).toMatchObject({
      status: 'eligible',
      triggers: [
        {
          category: 'missing_confirmation',
          targetedRuleId: rule.id,
          triggerSummary: expect.not.stringMatching(/[？?]/u),
          hypothesis: { asOf: '2026-11-13T00:00:00.000Z' },
        },
        { category: 'late_confirmation' },
      ],
    });
  });

  it('offers two native request triggers without any CEL rules', () => {
    const graph = createDomainGraph({ ...createDesktopFixture(), rules: [] });
    const [contract, request, confirmation] = steps;
    const current = {
      ...request!,
      values: { expired_at: '2026-11-12T08:00:00Z' },
    };
    const flow = { ...baseFlow, steps: [contract!, current, confirmation!] };
    for (const other of [contract!, confirmation!]) {
      expect(evaluateWhatIfCapability(graph, flow, other)).toMatchObject({
        status: 'not_applicable',
      });
    }
    expect(evaluateWhatIfCapability(graph, flow, current)).toMatchObject({
      status: 'eligible',
      triggers: [
        { category: 'missing_confirmation' },
        { category: 'late_confirmation' },
      ],
    });
    expect(evaluateWhatIfCapability(graph, baseFlow, request!).status).toBe(
      'eligible',
    );
  });

  it('reads the local completion gap to decide whether to block', () => {
    const model = createDesktopFixture();
    // No receipt exists in this trial. A collection can decide false on an
    // empty set; a single missing confirmation cannot supply a CEL binding.
    const rule = model.rules[0]!;
    rule.bindings = {
      receipts: { ref: steps[2]!.entityId, cardinality: 'many' },
    };
    rule.expression = 'size(receipts) > 0';
    const graph = createDomainGraph(model);
    const current = {
      ...steps[1]!,
      values: { expired_at: '2026-11-11T08:00:00Z' },
    };
    const capability = evaluateWhatIfCapability(graph, baseFlow, current);
    expect(capability.status).toBe('eligible');
    if (capability.status !== 'eligible')
      throw new Error('Expected a request trigger');
    const evaluation = evaluateWhatIfTrigger(
      graph,
      baseFlow,
      current,
      capability.triggers[0]!,
    );
    expect(evaluation.completionGap?.requestId).toBe(current.entityId);
    expect(hasWhatIfBreach(evaluation)).toBe(true);
    expect(hasWhatIfBreach()).toBe(false);
  });

  it('does not count rules on the contract as request triggers', () => {
    const model = createDesktopFixture();
    const request = model.entities.find(isFulfillmentRequest)!;
    request.attributes = request.attributes?.filter(
      (a) => a.timeRole !== 'deadline',
    );
    model.rules[0]!.kind = 'invariant';
    model.rules[0]!.expression = 'has(contract.signed_at)';
    model.rules[0]!.trigger = {
      event: 'on_emit',
      subjectRef: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
    };
    model.rules[0]!.bindings = {
      contract: { ref: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a' },
    };
    const graph = createDomainGraph(model);
    expect(evaluateWhatIfCapability(graph, baseFlow, steps[0]!)).toEqual({
      status: 'not_applicable',
    });
    expect(
      evaluateWhatIfCapability(
        graph,
        { ...baseFlow, steps: [steps[0]!] },
        steps[0]!,
      ),
    ).toEqual({
      status: 'not_applicable',
    });
    expect(evaluateWhatIfCapability(graph, baseFlow, steps[1]!).status).toBe(
      'story_only',
    );
  });
});

function evaluateWhatIfCapability(
  graph: DomainGraph,
  flow: WhatIfTraceInput,
  step: FlowStepTrace,
): WhatIfCapability {
  const entity = graph.getEntity(step.entityId);
  if (!isFulfillmentRequest(entity)) return { status: 'not_applicable' };
  const triggers = buildDeterministicWhatIfTriggers(graph, flow, step);
  return triggers.length
    ? { status: 'eligible', triggers }
    : { status: 'story_only' };
}
