import { readModelRoot } from '@evidence/model-io';
import { API_FIXTURES } from '../testing/fixtures.js';
import { buildDeliveryContract } from './modelDelivery.js';
import { compileSchema } from '../schemas/jsonSchema.js';
import { buildDeliveryRoutes } from './routes.js';

it('projects money as the same minor-unit object accepted by FM and native CEL', async () => {
  const { document } = await readModelRoot(`${API_FIXTURES}full-lifecycle/fm`);
  const entity = document.entities.find(
    (item) => item.id === '25cc1ca8-aa76-5b05-9b4f-cc85b10747f4',
  )!;
  entity.attributes!.push({
    name: 'total_money',
    label: '签约总价',
    meaning: '合同约定金额及币种',
    valueType: 'money',
    required: true,
  });
  const contract = buildDeliveryContract(
    document,
    buildDeliveryRoutes(document),
  );
  const schema = contract.components.schemas[
    'contract_product-procurement'
  ] as { properties: Record<string, unknown> };
  const validator = compileSchema(schema.properties['total_money']);
  expect(validator.validate({ minorUnits: 100000, currency: 'CNY' })).toBe(
    true,
  );
  expect(validator.validate({ minorUnits: -100, currency: 'USD' })).toBe(true);
  for (const value of [
    100000,
    { amount: 100000, currency: 'CNY' },
    { minorUnits: 1.5, currency: 'CNY' },
    { minorUnits: 100000, currency: '' },
  ])
    expect(validator.validate(value)).toBe(false);
});

it.each(['declared', 'reversed', 'reads first'] as const)(
  'keeps computed values out of the caller schema with routes ordered %s',
  async (order) => {
    const { document } = await readModelRoot(
      `${API_FIXTURES}full-lifecycle/fm`,
    );
    const entity = document.entities.find(
      (item) => item.id === '25cc1ca8-aa76-5b05-9b4f-cc85b10747f4',
    )!;
    entity.attributes!.push({
      name: 'total',
      label: '总额',
      meaning: '计算总额',
      valueType: 'decimal',
      required: true,
      derivedByRuleRef: 'rule.total',
    });
    document.rules.push({
      type: 'rule',
      id: 'rule.total',
      kind: 'derivation',
      contextRef: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
      label: '总额',
      description: '数量计算',
      bindings: { contract: { ref: entity.id } },
      expression: 'contract.quantity * 10',
      resultType: 'decimal',
      target: { entityRef: entity.id, attribute: 'total' },
    });
    const routes = buildDeliveryRoutes(document);
    const sign = routes.find((route) => route.purpose === 'sign')!;
    const ordered =
      order === 'reversed'
        ? routes.toReversed()
        : order === 'reads first'
          ? routes.toSorted(
              (a, b) => Number(b.method === 'GET') - Number(a.method === 'GET'),
            )
          : routes;
    const api = buildDeliveryContract(document, ordered);
    const schema = api.components.schemas['contract_product-procurement'] as {
      properties: Record<string, unknown>;
    };
    expect(schema.properties['quantity']).toBeDefined();
    expect(schema.properties['total']).toMatchObject({
      readOnly: true,
    });
    expect(schema.properties['signed_at']).toMatchObject({ readOnly: true });
    const operation = api.paths[sign.path]!['post'] as {
      requestBody: {
        content: {
          'application/json': {
            schema: {
              properties: Record<string, unknown>;
              additionalProperties: boolean;
            };
          };
        };
      };
      responses: Record<string, unknown>;
    };
    const input = operation.requestBody.content['application/json'].schema;
    expect(input.properties['total']).toBeUndefined();
    expect(input.properties['signed_at']).toBeUndefined();
    expect(input.additionalProperties).toBe(false);
    expect(Object.hasOwn(input.properties, 'quantity')).toBe(true);
    expect(operation.responses['201']).toMatchObject({
      headers: { Location: { schema: { format: 'uri-reference' } } },
    });
  },
);

it('uses model labels, numeric constraints and a strict preview for collections', async () => {
  const { document } = await readModelRoot(`${API_FIXTURES}full-lifecycle/fm`);
  const entity = document.entities.find(
    ({ id }) => id === '25cc1ca8-aa76-5b05-9b4f-cc85b10747f4',
  )!;
  if (entity.category !== 'evidence') throw new Error('Expected contract');
  const quantity = entity.attributes!.find(({ name }) => name === 'quantity')!;
  Object.assign(quantity, {
    label: '数量',
    meaning: '按件计量的订购数量',
    valueType: 'uint',
  });
  entity.attributes!.push(
    {
      name: 'remarks',
      label: '备注',
      meaning: '仅详情',
      valueType: 'string',
      required: false,
    },
    {
      name: 'tax',
      label: '税额',
      meaning: '固定税额',
      valueType: 'decimal',
      required: false,
    },
  );
  const base = {
    type: 'rule',
    label: '限制',
    description: '订购限制',
    contextRef: entity.contextRef!,
    bindings: { order: { ref: entity.id } },
  } as const;
  document.rules.push(
    {
      ...base,
      id: 'rule.limit',
      kind: 'precondition',
      expression:
        'order.quantity > 0u && 10u >= order.quantity && (order.quantity < 5u || order.quantity > 8u)',
      resultType: 'bool',
      trigger: { subjectRef: entity.id, event: 'before_emit' },
    },
    {
      ...base,
      id: 'rule.tax',
      kind: 'derivation',
      expression: '1.5',
      target: { entityRef: entity.id, attribute: 'tax' },
      resultType: 'decimal',
    },
  );
  const routes = buildDeliveryRoutes(document);
  const api = buildDeliveryContract(document, routes);
  const name = 'contract_product-procurement';
  const expected = {
    title: '数量',
    description: quantity.meaning,
    minimum: 1,
    maximum: 10,
  };
  expect(api.components.schemas[name]).toMatchObject({
    properties: {
      quantity: expected,
      remarks: { title: '备注' },
      tax: { default: 1.5 },
    },
  });
  const sign = routes.find(({ purpose }) => purpose === 'sign')!;
  expect(api.paths[sign.path]?.post?.requestBody).toMatchObject({
    content: {
      'application/json': { schema: { properties: { quantity: expected } } },
    },
  });
  const summary = api.components.schemas[`${name}Summary`];
  expect(summary).toMatchObject({
    additionalProperties: false,
    properties: { quantity: expected },
  });
  expect(summary).not.toHaveProperty('properties.remarks');
  const { validate } = compileSchema({
    ...summary,
    components: api.components,
  });
  const row = {
    id: 'order',
    quantity: 1,
    _links: { self: { href: '/order' } },
  };
  expect(validate(row)).toBe(true);
  expect(validate({ _links: row._links })).toBe(false);
  expect(validate({ ...row, remarks: 'extra' })).toBe(false);
  const noModeledId = buildDeliveryContract(
    document,
    routes.map((route) => ({
      ...route,
      outputFields: route.outputFields.filter((field) => field.name !== 'id'),
    })),
  );
  expect(noModeledId.components.schemas[`${name}Summary`]).toMatchObject({
    required: expect.arrayContaining(['id']),
    properties: { id: { title: '实例编号', readOnly: true } },
  });
});
