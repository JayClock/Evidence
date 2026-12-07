import { describe, expect, it } from 'vitest';
import {
  createDomainGraph,
  evaluateWhatIfTrigger,
  resolveStoryTraces,
} from '@evidence-poc/evidence-model-core';
import { isFulfillmentRequest } from '@evidence-poc/evidence-schema';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
import {
  createDesktopStoryFixture,
  storyFlow,
  storySnapshot,
} from '@evidence-poc/desktop-testing/story';
import {
  blockedStoryScenes,
  evaluateWhatIfCapability,
  hasWhatIfBreach,
} from './whatIfCapability';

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

  it('freezes direct and transitive dependents and leaves independent scenes available', () => {
    const [contract, request, confirmation] =
      storySnapshot().selected!.projection.scenes;
    const scenes = [
      contract!,
      request!,
      confirmation!,
      { ...request!, stepIndex: 4 },
      {
        ...confirmation!,
        stepIndex: 5,
        prerequisites: [
          { ...confirmation!.prerequisites[0]!, previousStepIndex: 3 },
        ],
      },
    ];
    expect([...blockedStoryScenes(scenes, 2).keys()]).toEqual([3, 5]);
  });

  it('returns from a confirmation or its supporting proof to the causal request instance', () => {
    const model = createDesktopFixture();
    const [contract, request, confirmation] = steps;
    const receipt = {
      type: 'entity',
      category: 'evidence',
      kind: 'other_evidence',
      id: '3a2ccaef-70d9-5956-a018-34b3cf78a9ff',
      key: 'evidence.receipt',
      name: 'Delivery Receipt',
      label: '签收回执',
    } as const;
    model.entities.push(receipt);
    model.relationships.push({
      type: 'relationship',
      kind: 'references',
      id: 'relation.receipt',
      label: '签收依据',
      sourceRef: receipt.id,
      targetRef: confirmation!.entityId,
    });
    const graph = createDomainGraph(model);
    const later = {
      ...request!,
      sequence: 4,
      stepId: 'again',
      ref: 'procurement#again',
    };
    const proof = {
      ...confirmation!,
      entityId: receipt.id,
      entityKind: receipt.kind,
      entityLabel: receipt.label,
      sequence: 5,
      stepId: 'receipt',
      ref: 'procurement#receipt',
      basedOn: ['procurement#step-3'],
    };
    const flow = { ...baseFlow, steps: [...steps, later, proof] };
    const target = { sequence: 2, entityLabel: '交付请求', hasTriggers: true };
    for (const current of [confirmation!, proof])
      expect(evaluateWhatIfCapability(graph, flow, current)).toEqual({
        status: 'not_applicable',
        target,
      });

    // The local repeat shares the inherited request's step ID, but only the parent story is cited.
    const inherited = {
      ...request!,
      storyId: 'parent',
      origin: 'fork_prefix' as const,
      ref: 'parent#step-2',
    };
    const local = {
      ...later,
      stepId: inherited.stepId,
      ref: 'procurement#step-2',
    };
    const inheritedConfirmation = {
      ...confirmation!,
      basedOn: ['parent#step-2'],
    };
    const branch = {
      ...baseFlow,
      steps: [contract!, inherited, inheritedConfirmation, local, proof],
    };
    expect(evaluateWhatIfCapability(graph, branch, proof)).toEqual({
      status: 'not_applicable',
      target,
    });
    const both = {
      ...proof,
      basedOn: [...proof.basedOn, 'procurement#step-2'],
    };
    expect(evaluateWhatIfCapability(graph, branch, both)).toMatchObject({
      target: { sequence: 4 },
    });
    expect(
      evaluateWhatIfCapability(graph, branch, { ...proof, basedOn: [] }),
    ).toMatchObject({ target: { sequence: 4 } });
  });

  it('finds a playable request ahead of a contract or near an unpaired proof', () => {
    const model = createDesktopFixture();
    const request = model.entities.find(isFulfillmentRequest)!;
    model.entities.push(
      { ...request, id: '0e7c0dc0-d929-55f5-a676-a08e743fc9e3' },
      {
        type: 'entity',
        category: 'evidence',
        kind: 'other_evidence',
        id: '571f0949-717e-5d83-a24b-14ebd8328cee',
        key: 'evidence.unpaired',
        name: 'Activity Record',
        label: '过程记录',
      },
    );
    const graph = createDomainGraph(model);
    const contract = steps[0]!;
    const unruled = { ...steps[1]!, entityId: 'request.unruled' };
    const inherited = {
      ...steps[1]!,
      storyId: 'parent',
      origin: 'fork_prefix' as const,
      ref: 'parent#step-2',
      sequence: 3,
    };
    const proof = {
      ...steps[2]!,
      entityKind: 'other_evidence' as const,
      entityId: '571f0949-717e-5d83-a24b-14ebd8328cee',
      basedOn: [],
      sequence: 5,
    };
    const local = {
      ...steps[1]!,
      stepId: 'again',
      ref: 'procurement#again',
      sequence: 6,
    };
    const flow = {
      ...baseFlow,
      steps: [contract, unruled, inherited, proof, local],
    };
    for (const current of [contract, proof])
      expect(evaluateWhatIfCapability(graph, flow, current)).toEqual({
        status: 'not_applicable',
        target: { sequence: 6, entityLabel: '交付请求', hasTriggers: true },
      });
    expect(
      evaluateWhatIfCapability(
        graph,
        { ...flow, steps: flow.steps.slice(0, -1) },
        contract,
      ),
    ).toMatchObject({ target: { sequence: 3, hasTriggers: true } });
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
      target: { sequence: 2, entityLabel: '交付请求', hasTriggers: true },
    });
    expect(evaluateWhatIfCapability(graph, flow, current)).toMatchObject({
      status: 'eligible',
      triggers: [
        {
          category: 'missing_confirmation',
          targetedRuleId: rule.id,
          triggerSummary: expect.not.stringMatching(/[？?]/u),
          hypothesis: { asOf: '2026-11-12T08:00:00.000Z' },
        },
        { category: 'late_confirmation' },
      ],
    });
  });

  it('finds a request with two native triggers from its contract and confirmation without any CEL rules', () => {
    const graph = createDomainGraph({ ...createDesktopFixture(), rules: [] });
    const [contract, request, confirmation] = steps;
    const current = {
      ...request!,
      values: { started_at: request!.asOf, expired_at: '2026-11-12T08:00:00Z' },
    };
    const flow = { ...baseFlow, steps: [contract!, current, confirmation!] };
    for (const other of [contract!, confirmation!]) {
      expect(evaluateWhatIfCapability(graph, flow, other)).toMatchObject({
        status: 'not_applicable',
        target: { sequence: current.sequence, hasTriggers: true },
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
    const graph = createDomainGraph(createDesktopFixture());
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

  it('does not count rules on the contract or offer a dead jump without another step', () => {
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
      target: { sequence: 2, entityLabel: '交付请求', hasTriggers: false },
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
