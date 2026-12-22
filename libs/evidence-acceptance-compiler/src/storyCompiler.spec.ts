import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { readModelDirectory } from '@evidence/model-io';
import { buildDelivery, buildDeliveryWithExamples } from '@evidence/api';
import {
  buildAcceptancePlan,
  validateAcceptancePlan,
} from './acceptancePlan.js';
import { projectCompiledExample } from './compiledExamples.js';
import { projectAcceptanceTests } from './projectSuite.js';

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
