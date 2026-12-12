import { expect, it } from 'vitest';
import { createCatalogModel, catalogIds } from '@evidence/model-core/testing';
import { buildDelivery } from './projector.js';
import { buildDeliveryRoutes } from './routes.js';
import { resolveEffectiveRoutes } from './routeSelection.js';
import { assertOpenApiContract } from '../openapi/validateContract.js';

it('locks lifecycle operations, leaves other methods optional and publishes strict schemas', async () => {
  const model = createCatalogModel();
  const routes = buildDeliveryRoutes(model);
  const { candidateRoutes } = resolveEffectiveRoutes(model, routes);
  const writes = candidateRoutes.filter(({ route }) => route.domainWrite);
  expect(writes).toHaveLength(8);
  expect(writes.filter((entry) => entry.locked)).toHaveLength(3);
  expect(writes.filter((entry) => entry.selected)).toHaveLength(3);
  const delivery = buildDelivery(model, {
    selectedOptionalRouteIds: [`route.delete.${catalogIds.chapter}`],
  });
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
  expect(patch.examples[0]?.inputs).toEqual({ status: 'published' });
  const remove = delivery.routes.find((route) => route.method === 'DELETE')!;
  expect(remove.path).toMatch(/^\/publishers\/\{.+\}\/chapters\/\{.+\}$/);
  expect(
    openapi.paths[remove.path]!.delete?.responses?.['204'],
  ).not.toHaveProperty('content');
});
