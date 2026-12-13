import { describe, expect, it } from 'vitest';
import { buildDelivery } from './projector.js';
import { createAcceptanceModel } from '../testing/acceptance.js';
import { buildDeliveryRoutes } from './routes.js';
import {
  computeLockedRouteIds,
  resolveEffectiveRoutes,
} from './routeSelection.js';
import { planDelivery } from '../publish/deliveryPlan.js';

const model = createAcceptanceModel();
const routes = buildDeliveryRoutes(model);
const optionalIds = resolveEffectiveRoutes(model, routes)
  .candidateRoutes.filter(({ locked }) => !locked)
  .map(({ route }) => route.id);

describe('route selection', () => {
  // Regression for d394dd3f9.
  it.each([false, true])(
    'retains the matching contextual reads for every selected command subset (top-level collections: %s)',
    (expose) => {
      const draft = { ...model, stories: [] };
      const commands = routes.filter(({ method }) => method === 'POST');
      for (let mask = 0; mask < 2 ** commands.length; mask++) {
        const selected = commands.filter((_, i) => mask & (1 << i));
        const readPaths = new Set(selected.map(({ path }) => path));
        const result = resolveEffectiveRoutes(
          draft,
          routes,
          { selectedOptionalRouteIds: selected.map(({ id }) => id) },
          undefined,
          expose,
        );
        expect(
          result.effectiveRoutes.filter(({ method }) => method === 'GET'),
        ).toEqual(
          routes.filter(
            (route) =>
              route.method === 'GET' &&
              readPaths.has(route.path) &&
              (route.path.includes('{') ||
                (expose && route.responseShape === 'collection')),
          ),
        );
      }
    },
  );

  it('locks story commands with their collection and detail reads', () => {
    const minimum = resolveEffectiveRoutes(model, routes);
    const commands = minimum.effectiveRoutes.filter(
      ({ method }) => method === 'POST',
    );
    expect(commands.map(({ purpose }) => purpose).sort()).toEqual([
      'confirm',
      'request',
      'sign',
    ]);
    for (const route of commands) {
      expect(minimum.candidateRoutes).toContainEqual({
        route,
        locked: true,
        selected: true,
      });
      expect(minimum.candidateRoutes).toContainEqual({
        route: expect.objectContaining({
          method: 'GET',
          path: route.itemPath,
          itemPath: route.itemPath,
          responseShape: 'item',
        }),
        locked: true,
        selected: true,
      });
    }
    for (const entry of minimum.candidateRoutes) {
      if (entry.route.responseShape === 'collection')
        expect(entry.locked).toBe(
          commands.some(({ path }) => path === entry.route.path),
        );
    }
    for (const command of commands)
      expect(minimum.candidateRoutes).toContainEqual({
        route: expect.objectContaining({ method: 'GET', path: command.path }),
        locked: true,
        selected: true,
      });
    const [formerlyOptional] = minimum.effectiveRoutes.filter(
      ({ method }) => method === 'GET',
    );
    const optional = minimum.candidateRoutes.find((entry) => !entry.locked)!;
    const selected = buildDelivery(model, {
      selectedOptionalRouteIds: [
        formerlyOptional!.id,
        optional.route.id,
        'retired',
      ],
    });
    expect(selected.routes.map(({ id, path }) => ({ id, path }))).toEqual(
      routes
        .filter(
          (route) =>
            route.id === optional.route.id ||
            minimum.effectiveRoutes.includes(route),
        )
        .map(({ id, path }) => ({ id, path })),
    );
    expect(selected.diagnostics).toContainEqual(
      expect.objectContaining({
        code: 'API_SELECTION_STALE_ROUTE',
        severity: 'warning',
        targetRef: 'retired',
      }),
    );
  });
  it('locks the result of an asynchronous story request even when its confirmation is not in the story', () => {
    const asyncModel = structuredClone(model);
    asyncModel.stories[0]!.steps.pop();
    const request = asyncModel.entities.find(
      (entity) => entity.kind === 'fulfillment_request',
    )!;
    if (request.category === 'evidence') request.asyncAcceptance = true;
    const confirmation = routes.find((route) => route.purpose === 'confirm')!;
    const pollId = `route.read.${request.id}`;
    const resultId = `route.read.${confirmation.entityRef}`;
    const candidates = buildDeliveryRoutes(asyncModel);
    expect(candidates.find(({ id }) => id === pollId)?.path).toBe(
      '/payment-requests/{paymentRequestId}',
    );
    expect(candidates.find(({ id }) => id === resultId)?.path).toBe(
      '/payment-confirmations/{paymentConfirmationId}',
    );
    const locked = computeLockedRouteIds(asyncModel, candidates);
    expect(locked.has(pollId)).toBe(true);
    expect(locked.has(resultId)).toBe(true);
    expect(locked.has(confirmation.id)).toBe(false);
    const syncModel = { ...asyncModel, entities: model.entities };
    expect(
      computeLockedRouteIds(syncModel, buildDeliveryRoutes(syncModel)).has(
        resultId,
      ),
    ).toBe(false);
  });
  // Regression for 07f361204.
  it.each([
    ['none', []],
    ['alternating', optionalIds.filter((_, index) => index % 2 === 0)],
    ['all', optionalIds],
  ] as const)(
    'keeps canonical navigation with %s of the optional routes',
    (_label, selected) => {
      const snapshot = buildDelivery(model, {
        selectedOptionalRouteIds: [...selected],
      });
      const ids = new Set(snapshot.routes.map((route) => route.id));
      expect(optionalIds.filter((id) => ids.has(id))).toEqual(selected);
      for (const edge of [...snapshot.hypermedia, ...snapshot.affordances]) {
        expect(ids.has(edge.sourceRouteId) && ids.has(edge.targetRouteId)).toBe(
          true,
        );
      }
      const sign = snapshot.routes.find((route) => route.purpose === 'sign')!;
      const signDetail = snapshot.routes.find(
        ({ method, path }) => method === 'GET' && path === sign.itemPath,
      )!;
      expect(snapshot.hypermedia).toContainEqual(
        expect.objectContaining({
          sourceRouteId: sign.id,
          targetRouteId: signDetail.id,
          rel: 'self',
        }),
      );
      const request = snapshot.routes.find(
        ({ purpose }) => purpose === 'request',
      )!;
      expect(snapshot.affordances).toContainEqual(
        expect.objectContaining({
          sourceRouteId: signDetail.id,
          targetRouteId: request.id,
        }),
      );
      expect(
        Object.values(
          snapshot.openapi.paths[sign.path]?.post?.responses?.['201']
            ?.content?.['application/hal+json']?.examples ?? {},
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
    },
  );
  it('publishes discovery alone when no business routes are selected', async () => {
    const plan = await planDelivery({ ...model, stories: [] });
    expect(plan.status).toBe('synced');
    if (plan.status !== 'synced') throw new Error(JSON.stringify(plan.issues));
    expect(
      JSON.parse(
        plan.files.find(({ path }) => path === 'openapi.json')!.content,
      ).paths,
    ).toEqual({ '/': { $ref: expect.stringMatching(/^\.\/paths\/root/) } });
  });
});
