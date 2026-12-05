import { describe, expect, it } from 'vitest';
import { buildDelivery } from './projector.js';
import { createAcceptanceModel } from '../testing/acceptance.js';
import { buildDeliveryRoutes } from './routes.js';
import {
  computeLockedRouteIds,
  resolveEffectiveRoutes,
} from './routeSelection.js';
import { planContextDelivery } from '../publish/contextPlan.js';

const model = createAcceptanceModel();
const routes = buildDeliveryRoutes(model);

describe('route selection', () => {
  it('locks story commands and keeps optional addresses stable across selection changes', () => {
    const minimum = resolveEffectiveRoutes(model, routes);
    expect(
      minimum.effectiveRoutes.map((route) => route.purpose).sort(),
    ).toEqual(['confirm', 'request', 'sign']);
    const optional = minimum.candidateRoutes.find((entry) => !entry.locked)!;
    const selected = buildDelivery(model, undefined, {
      schemaVersion: '1.0',
      selectedOptionalRouteIds: [optional.route.id, 'retired'],
    });
    expect(selected.routes).toEqual(
      routes.filter(
        (route) =>
          route.id === optional.route.id ||
          minimum.effectiveRoutes.includes(route),
      ),
    );
    expect(selected.diagnostics).toContainEqual(
      expect.objectContaining({
        code: 'API_SELECTION_STALE_ROUTE',
        severity: 'warning',
        targetRef: 'retired',
      }),
    );
  });
  it('locks polling and canonical result reads only for an asynchronous story request', () => {
    const asyncModel = structuredClone(model);
    const request = asyncModel.entities.find(
      (entity) => entity.kind === 'fulfillment_request',
    )!;
    if (request.category === 'evidence') request.asyncAcceptance = true;
    const locked = computeLockedRouteIds(
      asyncModel,
      buildDeliveryRoutes(asyncModel),
    );
    const confirmation = routes.find((route) => route.purpose === 'confirm')!;
    expect(locked).toEqual(
      new Set([
        ...computeLockedRouteIds(model, routes),
        `route.read.${request.id}`,
        `route.read.${confirmation.entityRef}`,
      ]),
    );
  });
  it('keeps canonical self in representations and removes unpublished navigation targets', () => {
    const snapshot = buildDelivery(model);
    const ids = new Set(snapshot.routes.map((route) => route.id));
    for (const edge of [...snapshot.hypermedia, ...snapshot.affordances]) {
      expect(ids.has(edge.sourceRouteId) && ids.has(edge.targetRouteId)).toBe(
        true,
      );
      expect(edge.rel).not.toBe('self');
    }
    const sign = snapshot.routes.find((route) => route.purpose === 'sign')!;
    expect(
      Object.values(
        snapshot.openapi.paths[sign.path]?.post?.responses?.['201']?.content?.[
          'application/hal+json'
        ]?.examples ?? {},
      ),
    ).toContainEqual(
      expect.objectContaining({
        value: expect.objectContaining({
          _links: expect.objectContaining({
            self: expect.objectContaining({ href: sign.itemPath }),
          }),
        }),
      }),
    );
  });
  it('skips empty contexts when there are no bound stories or optional routes', async () => {
    const plan = await planContextDelivery({ ...model, stories: [] });
    expect(plan.aggregate.paths).toEqual({});
    expect(
      plan.contexts.every(
        (context) => context.status === 'empty' && !context.contract,
      ),
    ).toBe(true);
  });
});
