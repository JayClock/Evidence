import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { buildDelivery } from '@evidence/api';
import { readModelDirectory } from '@evidence/model-io';
import { fuzzReadinessOf } from '@evidence/api/delivery';
import { negativeDefensesOf } from './negativeDefenses.js';
import { projectAcceptanceTests } from './projectSuite.js';

const example = () =>
  readModelDirectory(
    fileURLToPath(
      new URL(
        '../../../examples/column-subscription/.evidence/model',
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

it('groups compiled rejections by their effective HTTP route', async () => {
  const { document } = await example();
  const { routes, openapi } = buildDelivery(document);
  const negativeDefenses = negativeDefensesOf(document, routes, openapi);
  const entries = Object.entries(negativeDefenses);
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
