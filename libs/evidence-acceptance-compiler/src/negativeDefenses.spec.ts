import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { buildDelivery } from '@evidence/api';
import { readModelDirectory } from '@evidence/model-io';
import { fuzzReadinessOf } from '@evidence/api/delivery';
import { acceptanceReviewOf, negativeDefensesOf } from './negativeDefenses.js';
import { projectAcceptanceTests } from './projectSuite.js';
import {
  acceptanceOccurrenceOf,
  buildAcceptancePlan,
  validateAcceptancePlan,
} from './acceptancePlan.js';

const example = () =>
  readModelDirectory(
    fileURLToPath(
      new URL(
        '../../evidence-model-core/tests/fixtures/regression/column-subscription/.evidence/model',
        import.meta.url,
      ),
    ),
  );

it('compiles two payment implementations at the same slot without exporting the templates', async () => {
  const { document } = await example();
  const projection = projectAcceptanceTests(
    document,
    undefined,
    undefined,
    undefined,
    { readinessOnly: true },
  );
  expect(
    projection.storyReadiness.find(
      ({ storyId }) => storyId === 'subscribe-core',
    ),
  ).toMatchObject({ template: true, compiledPrefixLength: 0 });
  expect(
    projection.flows.some(
      ({ id }) => id === 'subscribe-core' || id === 'prepaid-deduct',
    ),
  ).toBe(false);
  for (const [id, returned] of [
    ['journey-subscribe-prepaid', 'deducted-1'],
    ['journey-subscribe-third-party', 'transfer'],
  ] as const) {
    const flow = projection.flows.find((flow) => flow.id === id)!;
    const proof = flow.steps.find(({ ref }) => ref.endsWith(`#${returned}`))!;
    const payment = flow.steps.find(
      ({ ref }) => ref === 'subscribe-core#paid-1',
    )!;
    expect(payment.dependencies).toContain(proof.ref);
    expect(
      projection.storyReadiness.find(({ storyId }) => storyId === id),
    ).toMatchObject({
      fullyReady: true,
      steps: expect.arrayContaining([
        expect.objectContaining({
          stepId: returned,
          status: 'compiled',
          callStack: [
            expect.objectContaining({
              parentStoryId: 'subscribe-core',
              slotStepId: 'payment-proof-slot',
            }),
          ],
        }),
      ]),
    });
  }
});

it('preserves distinct occurrences for two calls to one route and the same author step in two journeys', async () => {
  const { document } = await example();
  const delivery = buildDelivery(document);
  const projection = projectAcceptanceTests(
    document,
    delivery.routes,
    undefined,
    delivery.openapi,
  );
  const plan = validateAcceptancePlan(
    JSON.parse(
      JSON.stringify(
        buildAcceptancePlan(document, projection, { kind: 'workspace' }),
      ),
    ),
  );
  const locate = (flowId: string, ref: string) => {
    const step = plan.data.flows
      .find(({ id }) => id === flowId)
      ?.steps.find(({ occurrenceId }) => occurrenceId === ref);
    if (!step)
      throw new Error(`Fixture occurrence is missing: ${flowId}/${ref}`);
    return acceptanceOccurrenceOf(flowId, step);
  };
  const flowId = 'journey-monthly-royalty';
  const first = locate(flowId, 'sub1#paid-1');
  const second = locate(flowId, 'sub2#paid-1');
  expect(first.routeId).toBe(second.routeId);
  expect(first.occurrenceId).not.toBe(second.occurrenceId);
  const prepaid = locate('journey-subscribe-prepaid', 'subscribe-core#paid-1');
  const thirdParty = locate(
    'journey-subscribe-third-party',
    'subscribe-core#paid-1',
  );
  expect(prepaid.routeId).toBe(thirdParty.routeId);
  expect(prepaid.flowId).not.toBe(thirdParty.flowId);
}, 15_000);

it('groups compiled rejections by their effective HTTP route', async () => {
  const { document } = await example();
  const { routes, openapi } = buildDelivery(document);
  const review = acceptanceReviewOf(document, routes, openapi);
  const entries = Object.entries(review.negativeDefenses);
  expect(review.state).toBe('compiled');
  const cases = entries.flatMap(([, cases]) => cases ?? []);
  expect(
    cases.some(
      ({ occurrence, sourceOccurrence }) =>
        occurrence?.routeId !== sourceOccurrence?.routeId,
    ),
  ).toBe(true);
  for (const item of cases) {
    const origin =
      item.origin === 'derived' ? item.derivation : item.counterexample;
    const checks = review.flows
      .find(({ id }) => id === item.id)
      ?.steps.filter(({ provenance }) => provenance?.purpose === 'negative');
    expect(checks).toHaveLength(1);
    expect(item.occurrence).toEqual(
      acceptanceOccurrenceOf(item.id, checks![0]!, item.id),
    );
    expect(item.sourceOccurrence).toMatchObject({
      flowId: origin.sourceFlowId,
      occurrenceId: origin.sourceStepRef,
    });
    const actual = review.flows
      .find(({ id }) => id === origin.sourceFlowId)
      ?.steps.find(({ ref }) => ref === origin.sourceStepRef);
    expect(item.sourceOccurrence?.routeId).toBe(actual?.route.id);
  }
  expect(entries.length).toBeGreaterThan(0);
  expect(
    new Set(
      entries.flatMap(([, cases]) => cases?.map(({ status }) => status) ?? []),
    ),
  ).toEqual(new Set([304, 401, 403, 404, 405, 412, 422, 409]));
  for (const [routeId, cases] of entries) {
    const method = routes.find(({ id }) => id === routeId)?.method;
    expect(method).toBeDefined();
    if (method === 'GET') {
      expect(
        cases?.every(({ status }) => [304, 401, 404, 405].includes(status)),
      ).toBe(true);
      continue;
    }
    expect(cases).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: expect.any(String),
          actingRoleLabel: expect.any(String),
          reusedSteps: expect.any(Array),
          requestBody: expect.any(Object),
          responseBody: expect.objectContaining({
            status: expect.any(Number),
            code: expect.any(String),
          }),
        }),
      ]),
    );
  }
  expect(fuzzReadinessOf(openapi)).toMatchObject({
    ready: true,
    errorSchemaDeclared: true,
    badRequestDeclared: true,
  });
});

it('keeps draft contract readiness independent of story compilation and requires a 400 on every POST', async () => {
  const { document } = await example();
  const { routes, openapi } = buildDelivery(document);
  const draft = { ...document, stories: [], domainStories: [], journeys: [] };
  expect(negativeDefensesOf(draft, routes, openapi)).toEqual({});
  expect(fuzzReadinessOf(openapi).ready).toBe(true);
  const post = Object.values(openapi.paths).find(({ post }) => post)?.post;
  if (!post?.responses) throw new Error('Fixture has no write response');
  delete post.responses['400'];
  expect(fuzzReadinessOf(openapi)).toMatchObject({
    ready: false,
    errorSchemaDeclared: true,
    badRequestDeclared: false,
  });
});
