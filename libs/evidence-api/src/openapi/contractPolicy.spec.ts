import { expect, it } from 'vitest';
import { createProcurementModel } from '@evidence/model-core/testing';
import { workspaceConfigSchema } from '@evidence/schema';
import { selectAllRoutes } from '../testing/selectedRoutes.js';
import { buildDelivery } from '../projection/projector.js';
import { splitOpenApiContract } from './splitContract.js';
import { assertOpenApiContract } from './validateContract.js';

it('supports opt-out from discovery and validates lifecycle bounds', () => {
  const { delivery } = workspaceConfigSchema.parse({
    delivery: {
      hypermedia: { exposeApiRoot: false, exposeTopLevelCollections: false },
    },
  });
  expect(delivery.idempotency.payloadMismatchStatus).toBe(422);
  const model = createProcurementModel();
  const { openapi } = buildDelivery(model, undefined, delivery);
  expect(openapi.paths).not.toHaveProperty('/');
  expect(openapi.paths['/procurements']?.get).toBeUndefined();
  expect(JSON.stringify(openapi)).not.toContain('"start":{"href"');
  for (const hypermedia of [
    { curieHrefTemplate: 'https://example.com/missing' },
    { deprecation: '2026-02-01T00:00:00Z', sunset: '2026-01-01T00:00:00Z' },
  ])
    expect(
      workspaceConfigSchema.safeParse({ delivery: { hypermedia } }).success,
    ).toBe(false);
});

it.each(['cursor', 'offset'] as const)(
  'publishes configured auth, writes and %s reads',
  async (style) => {
    const model = createProcurementModel();
    const { delivery } = workspaceConfigSchema.parse({
      delivery: {
        auth: {
          scheme: 'apiKey',
          apiKeyHeader: 'X-Customer-Key',
          publicReadContexts: ['domain'],
        },
        cache: {
          domainPolicy: 'public, max-age=30',
          evidencePolicy: 'no-store',
          etag: 'none',
          vary: ['Accept-Language'],
        },
        idempotency: {
          collectionWriteMode: 'required',
          headerName: 'X-Request-Key',
          payloadMismatchStatus: 422,
        },
        pagination: { style, defaultPageSize: 5, maxPageSize: 10 },
      },
    });
    const { openapi, routes } = buildDelivery(
      model,
      selectAllRoutes(model),
      delivery,
    );
    const write = routes.find((r) => r.idempotencyHeader)!;
    const collection = routes.find((r) => r.pagination && !r.requiresAuth)!;
    const post = openapi.paths[write.path]!.post!;
    const get = openapi.paths[collection.path]!.get!;
    expect(openapi.components.securitySchemes).toEqual({
      ApiKeyAuth: { type: 'apiKey', in: 'header', name: 'X-Customer-Key' },
    });
    expect(post.security).toEqual([{ ApiKeyAuth: [] }]);
    expect(post.parameters).toContainEqual(
      expect.objectContaining({ name: 'X-Request-Key', required: true }),
    );
    expect(post.responses).toHaveProperty('401');
    expect(post.responses?.['422']).toMatchObject({
      description: expect.stringContaining('幂等键'),
    });
    expect(get.security).toEqual([]);
    expect(get.responses).not.toHaveProperty('401');
    expect(get.responses).not.toHaveProperty('304');
    expect(collection.cacheContract?.vary).toEqual(['Accept-Language']);
    expect(
      routes.find((r) => r.cacheContract && r.requiresAuth)?.cacheContract
        ?.vary,
    ).toEqual(['Accept-Language', 'X-Customer-Key']);
    expect(get.parameters).toContainEqual(
      expect.objectContaining({ name: style, in: 'query' }),
    );
    expect(get.parameters).toContainEqual(
      expect.objectContaining({
        name: 'limit',
        schema: { type: 'integer', minimum: 1, maximum: 10, default: 5 },
      }),
    );
    await assertOpenApiContract(splitOpenApiContract(openapi).files);
  },
);
