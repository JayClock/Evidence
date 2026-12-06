import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { buildDelivery } from '@evidence-poc/evidence-api';
import { readModelDirectory } from '@evidence-poc/evidence-model-io';
import { negativeDeliveryPreviewOf } from './negativeDeliveryPreview.js';

const example = () =>
  readModelDirectory(
    fileURLToPath(
      new URL(
        '../../../../examples/column-subscription/.evidence/model',
        import.meta.url,
      ),
    ),
  );

it('groups compiled rejections by their effective POST route', async () => {
  const { document } = await example();
  const { routes, openapi } = buildDelivery(document);
  const { negativeDefenses, fuzzReadiness } = negativeDeliveryPreviewOf(
    document,
    routes,
    openapi,
  );
  const entries = Object.entries(negativeDefenses);
  expect(entries.length).toBeGreaterThan(0);
  expect(
    new Set(
      entries.flatMap(([, cases]) => cases?.map(({ status }) => status) ?? []),
    ),
  ).toEqual(new Set([403, 422, 409]));
  for (const [routeId, cases] of entries) {
    expect(routes.find(({ id }) => id === routeId)?.method).toBe('POST');
    expect(cases).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: expect.any(String),
          actingRoleLabel: expect.any(String),
          reusedStepCount: expect.any(Number),
          requestBody: expect.any(Object),
          responseBody: { code: expect.any(String) },
        }),
      ]),
    );
  }
  expect(fuzzReadiness).toMatchObject({
    ready: true,
    errorSchemaDeclared: true,
    badRequestDeclared: true,
  });
});

it('keeps draft contract readiness independent of story compilation and requires a 400 on every POST', async () => {
  const { document } = await example();
  const { routes, openapi } = buildDelivery(document);
  const draft = { ...document, stories: [] };
  expect(negativeDeliveryPreviewOf(draft, routes, openapi)).toMatchObject({
    negativeDefenses: {},
    fuzzReadiness: { ready: true },
  });
  const post = Object.values(openapi.paths).find(({ post }) => post)?.post;
  if (!post?.responses) throw new Error('Fixture has no write response');
  delete post.responses['400'];
  expect(
    negativeDeliveryPreviewOf(draft, routes, openapi).fuzzReadiness,
  ).toMatchObject({
    ready: false,
    errorSchemaDeclared: true,
    badRequestDeclared: false,
  });
});
