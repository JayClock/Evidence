import { expect, it } from 'vitest';
import { createCatalogModel } from '@evidence/model-core/testing';
import { buildDelivery } from '@evidence/api';
import { projectAcceptanceTests } from './projectSuite.js';
it('captures ancestor identities, uses the latest root version and proves all six domain defenses', () => {
  const model = createCatalogModel();
  const { routes, openapi } = buildDelivery(model);
  const suite = projectAcceptanceTests(model, routes, undefined, openapi);
  const [create, add, publish] = suite.flows[0]!.steps;
  expect(Object.values(add!.parameters)).toEqual(Object.keys(create!.captures));
  expect(publish!.ifMatchFrom).toBe(add!.ref);
  expect(suite.networkCoverage.domainWrite).toMatchObject({
    covered: 3,
    total: 3,
  });
  expect(
    new Set(suite.flows.flatMap((flow) => flow.derivation?.rule ?? [])),
  ).toEqual(
    new Set([
      'auth.forbidden_role',
      'auth.foreign_instance',
      'domain.before_write',
      'domain.on_write',
      'request.preconditionFailed',
      'input.forbidden_field',
    ]),
  );
});
