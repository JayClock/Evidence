import { expect, it } from 'vitest';
import { createCatalogModel, catalogIds } from '@evidence/model-core/testing';
import { buildDelivery } from './projector.js';
import { buildDeliveryRoutes } from './routes.js';
import { resolveEffectiveRoutes } from './storyRouteActivation.js';
import { assertOpenApiContract } from '../openapi/validateContract.js';

it('publishes only authored lifecycle operations and publishes strict schemas', async () => {
  const model = createCatalogModel();
  const routes = buildDeliveryRoutes(model);
  const { effectiveRoutes, uncoveredCapabilities } = resolveEffectiveRoutes(
    model,
    routes,
  );
  expect(effectiveRoutes.filter((r) => r.domainWrite)).toHaveLength(3);
  expect(uncoveredCapabilities.filter((r) => r.domainWrite)).toHaveLength(5);
  const story = model.domainStories![0]!;
  story.steps.splice(
    2,
    1,
    {
      id: 'delete',
      operation: 'delete',
      entityRef: catalogIds.chapter,
      targetStepRef: 'add',
      actingRoleRef: catalogIds.admin,
      values: {},
    },
    { ...story.steps[2]!, values: { status: 'draft' } },
  );
  const delivery = buildDelivery(model);
  expect(delivery.affordances).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ rel: 'ev:delete-chapter' }),
      expect.objectContaining({ rel: 'ev:update-publisher' }),
    ]),
  );
  expect(delivery.diagnostics.filter((d) => d.severity === 'error')).toEqual(
    [],
  );
  const { openapi } = delivery;
  await assertOpenApiContract(openapi);
  const patch = delivery.routes.find((route) => route.method === 'PATCH')!;
  expect(openapi.paths[patch.path]!.patch?.parameters).toContainEqual(
    expect.objectContaining({ name: 'If-Match', required: true }),
  );
  expect(openapi.components.schemas.party_publisherPatchRequest).toMatchObject({
    additionalProperties: false,
    properties: { status: expect.anything() },
  });
  expect(openapi.components.schemas.party_publisherCreateRequest).toMatchObject(
    { additionalProperties: false, required: ['status'] },
  );
  expect(patch.examples[0]?.inputs).toEqual({ status: 'draft' });
  const remove = delivery.routes.find((route) => route.method === 'DELETE')!;
  expect(remove.path).toMatch(/^\/publishers\/\{.+\}\/chapters\/\{.+\}$/);
  expect(
    openapi.paths[remove.path]!.delete?.responses?.['204'],
  ).not.toHaveProperty('content');
});
