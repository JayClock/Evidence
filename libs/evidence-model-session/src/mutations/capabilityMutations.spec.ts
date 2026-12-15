import { expect, it } from 'vitest';
import { createCapabilityModel } from '@evidence/model-core/testing';
import { createModelSession } from '../index.js';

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
