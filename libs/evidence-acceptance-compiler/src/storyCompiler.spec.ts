import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { readModelDirectory } from '@evidence/model-io';
import { buildDelivery, buildDeliveryWithExamples } from '@evidence/api';
import {
  analyzeStoryFlows,
  applyStoryAnalysis,
  createStoryIndex,
} from '@evidence/model-core';
import { createRehearsablePaymentModel } from '@evidence/model-core/testing';
import type { CapabilityOperationAST } from '@evidence/schema';
import {
  buildAcceptancePlan,
  validateAcceptancePlan,
} from './acceptancePlan.js';
import { projectCompiledExample } from './compiledExamples.js';
import { projectAcceptanceTests } from './projectSuite.js';

it('replays a capability pair and the actual request transition into one same-instance receipt', () => {
  const model = createRehearsablePaymentModel();
  const story = model.stories[0]!;
  const [signed, requested, confirmed] = story.steps;
  const request = model.entities.find(
    ({ id }) => id === requested!.workObjectRef,
  )!;
  const receipt = model.entities.find(
    ({ id }) => id === confirmed!.workObjectRef,
  )!;
  const roleRef = '41d11a29-34bc-430a-a5e9-19f83bbe7e1c';
  const operation: CapabilityOperationAST = {
    name: 'settle',
    label: '核销',
    description: '记录核销余额',
    inputs: [],
    outputs: [
      {
        name: 'account',
        label: '账户编号',
        meaning: '核销的账户',
        valueType: 'id',
        required: false,
      },
      {
        name: 'prior',
        label: '核销前金额',
        meaning: '账户核销前的余额',
        valueType: 'money',
        required: false,
      },
      {
        name: 'next',
        label: '核销后金额',
        meaning: '账户核销后的余额',
        valueType: 'money',
        required: false,
      },
    ],
    errors: [],
    storyStateChanges: [
      {
        entityRef: signed!.workObjectRef,
        field: 'settlement_balance',
        instanceIdOutput: 'account',
        beforeOutput: 'prior',
        afterOutput: 'next',
      },
    ],
  };
  model.entities
    .find(({ id }) => id === signed!.workObjectRef)!
    .attributes!.push({
      name: 'settlement_balance',
      label: '结算余额',
      meaning: '结算账户的金额',
      valueType: 'money',
      required: false,
    });
  model.entities.push({
    type: 'entity',
    category: 'role',
    kind: 'domain',
    id: roleRef,
    key: 'role.settlement',
    name: 'Settlement',
    label: '结算服务',
    contextRef: story.primaryContextRef,
    capabilities: [operation],
  });
  model.relationships.push({
    type: 'relationship',
    kind: 'references',
    id: 'relation.receipt-settlement',
    sourceRef: receipt.id,
    targetRef: roleRef,
    label: '结算',
  });
  receipt.attributes!.push(
    ...operation.outputs.map((output) => ({
      ...output,
      source: {
        kind: 'capability-output' as const,
        roleRef,
        operation: operation.name,
        output: output.name,
      },
    })),
  );
  const before = { currency: 'CNY', minorUnits: 200 };
  const after = { currency: 'CNY', minorUnits: 0 };
  Object.assign(confirmed!.values, {
    account: 'account-17',
    prior: before,
    next: after,
  });
  const delivery = buildDelivery(model, undefined, () => false);
  const index = createStoryIndex(model);
  const raw = index.read(story.id).projection;
  const compile = () =>
    projectAcceptanceTests(model, delivery.routes, story.id, delivery.openapi, {
      delivery,
      readinessOnly: true,
      includeStoryStateChanges: true,
    });
  const { storyReadiness } = compile();
  expect(storyReadiness[0]?.steps.flatMap(({ ownGaps }) => ownGaps)).toEqual(
    [],
  );
  const analysis = analyzeStoryFlows(model, storyReadiness, index).find(
    ({ flowId }) => flowId === story.id,
  )!;
  const result = applyStoryAnalysis(raw, analysis);
  expect(raw.scenes.at(-1)?.documentCard).not.toHaveProperty('businessChanges');
  expect(
    result.scenes
      .slice(0, 2)
      .map(({ documentCard }) => documentCard.businessChanges),
  ).toEqual([undefined, undefined]);
  expect(result.scenes.at(-1)?.documentCard.businessChanges).toMatchObject([
    {
      entityRef: request.id,
      instanceId: 'request-17',
      field: 'requestState',
      before: 'open',
      after: 'completed',
      beforeLabel: '待履约',
      afterLabel: '已完成',
      source: {
        kind: 'offline-lifecycle',
        requestStepRef: 'payment#request',
        stepRef: 'payment#confirm',
        event: 'on_emit',
        ruleRefs: ['rule.payment-completed'],
      },
    },
    {
      entityRef: signed!.workObjectRef,
      instanceId: 'account-17',
      field: 'settlement_balance',
      fieldLabel: '结算余额',
      before,
      after,
      beforeLabel: '¥2.00',
      afterLabel: '¥0.00',
      unit: 'CNY',
      source: {
        kind: 'capability-observation',
        roleRef,
        operation: 'settle',
        instanceIdOutput: 'account',
        beforeOutput: 'prior',
        afterOutput: 'next',
        stepRef: 'payment#confirm',
      },
    },
  ]);
  delete confirmed!.values.next;
  const incomplete = compile().storyReadiness[0]?.steps.at(-1)?.stateChanges;
  expect(incomplete?.map(({ field }) => field)).toEqual(['requestState']);
});

it('reads domain fixtures before the first business write and retains seed data for offline runs', async () => {
  const { document, issues } = await readModelDirectory(
    fileURLToPath(
      new URL(
        '../../evidence-model-core/tests/fixtures/acceptance/home-renovation/.evidence/model',
        import.meta.url,
      ),
    ),
  );
  expect(issues).toEqual([]);
  const { routes, openapi } = buildDelivery(document);
  const suite = projectAcceptanceTests(document, routes, undefined, openapi, {
    includeDerivedNegative: false,
  });
  expect(suite.networkCoverage.domainRead?.covered).toBeGreaterThan(0);
  const flows = suite.flows.filter((flow) => flow.origin === 'authored');
  expect(
    flows.some(({ domainSeeds }) => domainSeeds.some(({ path }) => path)),
  ).toBe(true);
  for (const flow of flows) {
    const seeds = flow.domainSeeds.filter((seed) => seed.path);
    expect(flow.steps.slice(0, seeds.length).map((step) => step.ref)).toEqual(
      seeds.map((seed) => seed.ref),
    );
    for (const [index, seed] of seeds.entries()) {
      const step = flow.steps[index]!;
      expect(step).toMatchObject({
        stepKind: 'domain_read',
        navigation: { kind: 'entry', path: seed.path },
        status: 200,
        responseSchemaRef: step.route.entityKey,
      });
      expect(step.omitAuth).toBe(
        step.route.requiresAuth === false ? true : undefined,
      );
      expect(suite.examples.get(step.exampleRef!)).toEqual({
        origin: step.provenance,
        value: seed.values,
      });
      if (seed.values.id)
        expect(Object.values(step.captures)).toContain('$.id');
    }
  }
});

it('keeps reused aggregate IDs, fixture sources and delegated calls specific to their flow', async () => {
  const { document, issues } = await readModelDirectory(
    fileURLToPath(
      new URL(
        '../../evidence-model-core/tests/fixtures/regression/column-subscription/.evidence/model',
        import.meta.url,
      ),
    ),
  );
  expect(issues).toEqual([]);
  const { value: projection, delivery } = buildDeliveryWithExamples(
    document,
    {},
    (snapshot) => {
      const value = projectAcceptanceTests(
        document,
        snapshot.routes,
        undefined,
        snapshot.openapi,
        { delivery: snapshot, includeDerivedNegative: false },
      );
      return { value, includeExample: projectCompiledExample(value) };
    },
  );
  const plan = buildAcceptancePlan(document, projection);
  const flow = (id: string) => plan.data.flows.find((item) => item.id === id)!;
  const lifecycle = flow('column-lifecycle');
  const paid = flow('journey-subscribe-third-party');
  const prepaid = flow('journey-subscribe-prepaid');
  const publisher = 'column-lifecycle#publisher';
  const original = lifecycle.steps.find(
    (step) => step.occurrenceId === publisher,
  )!;
  const reused = paid.steps.find((step) => step.occurrenceId === publisher)!;
  const fact = (step: typeof original) => plan.data.examples[step.exampleRef!]!;
  expect(paid.dependsOnFlows).toContain(lifecycle.id);
  expect(prepaid.dependsOnFlows).not.toContain(lifecycle.id);
  expect(fact(original).value.id).toBe('party.publisher-1');
  expect(fact(reused).value.id).toBe('publisher-main');
  expect(reused.exampleRef).not.toBe(original.exampleRef);
  const publicExample = delivery.routes
    .find((route) => route.id === original.route.id)!
    .examples.find((example) => example.occurrenceId === publisher)!;
  expect(publicExample.value).toEqual(fact(original).value);
  for (const journey of [paid, prepaid]) {
    const preflight = journey.steps.find(
      (step) => step.stepKind === 'domain_read',
    )!;
    expect(fact(preflight)).toEqual({
      origin: expect.objectContaining({
        kind: 'fixture',
        journeyId: journey.id,
      }),
      value: journey.domainSeeds[0]!.values,
    });
    const delegated = journey.steps.find(
      (step) => step.provenance.sourceKind === 'delegated' && step.generatedId,
    )!;
    expect(fact(delegated).origin.callStack?.length).toBeGreaterThan(0);
    expect(fact(delegated).origin.journeyId).toBe(journey.id);
    expect(fact(delegated).value.id).toBe(delegated.generatedId);
    const advertised = delivery.routes
      .find((route) => route.id === delegated.route.id)!
      .examples.find(
        (example) =>
          example.flowId === journey.id &&
          example.occurrenceId === delegated.occurrenceId,
      );
    expect(advertised?.value.id).toBe(delegated.generatedId);
  }
  reused.exampleRef = original.exampleRef;
  expect(() => validateAcceptancePlan(plan)).toThrow('ACCEPTANCE_PLAN_BINDING');
});
