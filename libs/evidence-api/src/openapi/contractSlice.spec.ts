import { buildSelectedDelivery } from '../testing/selectedRoutes.js';
import { createAcceptanceModel } from '../testing/acceptance.js';
import { componentName } from '../shared/primitives.js';
import { contractSliceOf } from './contractSlice.js';
import { assertOpenApiContract } from './validateContract.js';

it('retains transitive component references without reading unrelated or literal references', async () => {
  const snapshot = buildSelectedDelivery(createAcceptanceModel(), 'hal-forms');
  const route = snapshot.routes.find(
    ({ id, entityRef, entityKey }) =>
      entityKey === 'request.payment' && id === `route.read.${entityRef}`,
  )!;
  const name = componentName(route.entityKey);
  const schemas = snapshot.openapi.components.schemas;
  schemas[name] = {
    ...schemas[name],
    properties: { nested: { $ref: '#/components/schemas/Nested' } },
  };
  schemas.Nested = {
    type: 'object',
    properties: { leaf: { $ref: '#/components/schemas/Leaf' } },
    examples: [{ $ref: '#/components/schemas/NotAReference' }],
  };
  schemas.Leaf = { type: 'string' };
  schemas.Unused = { $ref: '#/components/schemas/Absent' };
  const original = structuredClone(snapshot.openapi);
  const view = contractSliceOf(snapshot, [route], 'Scoped view');
  expect(view.paths).toEqual({
    [route.path]: { get: original.paths[route.path]!.get },
  });
  expect(view.components.schemas).toMatchObject({
    [name]: original.components.schemas[name],
    Nested: original.components.schemas.Nested,
    Leaf: original.components.schemas.Leaf,
    HALFormsTemplates: original.components.schemas.HALFormsTemplates,
  });
  expect(view.components.schemas).not.toHaveProperty('Unused');
  expect(snapshot.openapi).toEqual(original);
  await assertOpenApiContract(view);
  delete schemas.Leaf;
  expect(() => contractSliceOf(snapshot, [route], 'Broken view')).toThrow(
    /Leaf/,
  );
});
