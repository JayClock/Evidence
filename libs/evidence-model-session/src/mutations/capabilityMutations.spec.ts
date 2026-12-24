import { expect, it } from 'vitest';
import { createCapabilityModel } from '@evidence/model-core/testing';
import {
  parseModelSourceFiles,
  serializeDomainModel,
} from '@evidence/model-core';
import { createModelSession } from '../index.js';

it('authors and round-trips an optional capability observation binding', () => {
  const model = createCapabilityModel();
  const role = model.entities.find(({ key }) => key === 'role.pricing')!;
  if (role.category !== 'role') throw Error('Invalid pricing fixture');
  const target = model.entities.find(
    ({ key }) => key === 'party.seller-sales',
  )!;
  target.attributes = [
    {
      name: 'order_quantity',
      label: '待发数量',
      meaning: '按件计量',
      valueType: 'int',
      required: false,
    },
  ];
  const original = role.capabilities![0]!;
  const changes = [
    {
      entityRef: target.id,
      field: 'order_quantity',
      instanceIdOutput: 'reference',
      beforeOutput: 'prior_units',
      afterOutput: 'units',
    },
  ];
  const session = createModelSession({ document: model });
  session.dispatch({
    operator: 'upsert_entities',
    input: {
      entities: [
        {
          ref: role.id,
          capabilities: {
            upsert: [
              {
                ...original,
                outputs: [
                  ...original.outputs,
                  { ...original.outputs[0]!, name: 'prior_units' },
                ],
                storyStateChanges: changes,
              },
            ],
          },
        },
      ],
    },
  });
  const parsed = parseModelSourceFiles(
    serializeDomainModel(session.getDocument()),
    { validate: true },
  );
  expect(parsed.issues).toEqual([]);
  expect(
    parsed.document.entities.find(({ id }) => id === role.id),
  ).toMatchObject({
    capabilities: [{ name: 'assess', storyStateChanges: changes }],
  });
  expect(() =>
    session.dispatch({
      operator: 'upsert_entities',
      input: {
        entities: [
          { ref: target.id, attributes: { remove: ['order_quantity'] } },
        ],
      },
    }),
  ).toThrow(/still referenced/);
  expect(() =>
    session.dispatch({
      operator: 'delete_entities',
      input: { entityRefs: [target.id], cascade: true },
    }),
  ).toThrow(/still referenced/);
});

it('requires explicit cascading removal of field bindings and the last boundary reference, and supports undo', () => {
  const model = createCapabilityModel();
  const role = model.entities.find((e) => e.key === 'role.pricing')!;
  const session = createModelSession({ document: model });
  const input = { roleRef: role.id, operation: 'assess' };
  expect(() =>
    session.dispatch({
      operator: 'upsert_entities',
      input: {
        entities: [
          { ref: input.roleRef, capabilities: { remove: [input.operation] } },
        ],
      },
    }),
  ).toThrow(/仍被引用/);
  session.dispatch({
    operator: 'upsert_entities',
    input: {
      entities: [
        {
          ref: input.roleRef,
          capabilities: { remove: [input.operation], cascade: true },
        },
      ],
    },
  });
  const current = session.getDocument();
  expect(current.entities.find((e) => e.id === role.id)).not.toHaveProperty(
    'capabilities',
  );
  expect(current.relationships.some((e) => e.targetRef === role.id)).toBe(
    false,
  );
  expect(
    current.entities
      .flatMap((e) => e.attributes ?? [])
      .some((a) => a.source?.kind === 'capability-output'),
  ).toBe(false);
  session.undo();
  expect(session.getDocument()).toEqual(model);
});
