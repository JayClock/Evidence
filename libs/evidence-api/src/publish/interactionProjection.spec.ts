import { createProcurementModel } from '@evidence/model-core/testing';
import { workspaceConfigSchema } from '@evidence/schema';
import { problemCodes } from '../hypermedia/problem.js';
import { rootLinks } from '../hypermedia/discovery.js';
import { buildDelivery } from '../projection/projector.js';
import { allowedCallerRoleRefs } from '../projection/addressing.js';
import { selectAllRoutes } from '../testing/selectedRoutes.js';
import { interactionProjection } from './interactionProjection.js';
import { releaseFilesOf } from './releaseFiles.js';

it('publishes only selected operations, with distinct root relations, public reads and an exhaustive problem catalog', () => {
  const model = createProcurementModel();
  const { delivery } = workspaceConfigSchema.parse({
    delivery: { auth: { publicReadContexts: ['domain'] } },
  });
  const bundle = buildDelivery(model, selectAllRoutes(model), delivery);
  const map = interactionProjection(bundle);
  const published = releaseFilesOf(bundle).find(
    (file) => file.path === 'interaction-map.json',
  )!;
  expect(JSON.parse(published.content)).toEqual(map);
  expect(map.problems.map((problem) => problem.code)).toEqual(problemCodes);
  expect(new Set(map.problems.map((problem) => problem.category)).size).toBe(7);
  expect(map.roles.find((r) => r.roleRef === 'anonymous')?.operations).toEqual(
    expect.arrayContaining([expect.objectContaining({ method: 'GET' })]),
  );
  for (const role of map.roles) {
    const links = rootLinks(bundle.routes, delivery.hypermedia, role.roleRef);
    if (role.roleRef === 'anonymous') expect(role.entryRels).toEqual([]);
    else
      expect(role.entryRels).toEqual(
        Object.keys(links)
          .filter((rel) => rel.startsWith('ev:'))
          .sort(),
      );
    for (const op of role.operations) {
      expect(
        bundle.openapi.paths[op.path]?.[op.method === 'GET' ? 'get' : 'post']
          ?.operationId,
      ).toBe(op.operationId);
      if (role.roleRef === 'anonymous') expect(op.method).toBe('GET');
    }
  }
  const hidden = buildDelivery(model, undefined, {
    ...delivery,
    hypermedia: { ...delivery.hypermedia, exposeApiRoot: false },
  });
  const selected = interactionProjection(hidden);
  expect(selected.roles.flatMap((role) => role.entryRels)).toEqual([]);
  expect(new Set(selected.resources.map((r) => r.entityRef))).toEqual(
    new Set(hidden.routes.map((route) => route.entityRef)),
  );
});

// Regression for 3ab5ac2bb. Every anonymous operation must pass both gates.
it.each([
  { scheme: 'none' },
  { scheme: 'bearer', publicReadContexts: ['domain'] },
  { scheme: 'bearer', publicReadContexts: ['domain', 'contract'] },
])('limits anonymous discovery under auth policy %j', (auth) => {
  const model = createProcurementModel();
  const { delivery } = workspaceConfigSchema.parse({
    delivery: { auth },
  });
  const bundle = buildDelivery(model, selectAllRoutes(model), delivery);
  const anonymous = interactionProjection(bundle).roles.find(
    (role) => role.roleRef === 'anonymous',
  )!;
  const links = rootLinks(bundle.routes, delivery.hypermedia);
  expect(anonymous.entryRels).toEqual(
    bundle.openapi.paths['/']?.get?.security?.length
      ? []
      : Object.keys(links)
          .filter((rel) => rel.startsWith('ev:'))
          .sort(),
  );
  expect(anonymous.operations.map((op) => op.operationId)).toEqual(
    bundle.routes
      .filter(
        (route) =>
          route.requiresAuth === false &&
          allowedCallerRoleRefs(route).length === 0,
      )
      .map((route) => route.operationId),
  );
});
