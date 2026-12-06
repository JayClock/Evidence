import { expect, it } from 'vitest';
import { createCapabilityModel } from '../testing/modelFixture.js';
import { createModelSession, prepareCommittedTransaction } from '../index.js';

it('requires explicit cascading removal of field bindings and the last boundary reference, and supports undo', () => {
  const model = createCapabilityModel();
  const role = model.entities.find((e) => e.key === 'role.pricing')!;
  const session = createModelSession({ document: model });
  const input = { roleRef: role.id, operation: 'assess' };
  expect(() =>
    session.dispatch({ operator: 'remove_role_capability', input }),
  ).toThrow(/仍被引用/);
  session.dispatch({
    operator: 'remove_role_capability',
    input: { ...input, cascade: true },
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
it('protects operation contracts against nested patches and enclosing replacements', () => {
  const model = createCapabilityModel();
  const i = model.entities.findIndex((e) => e.key === 'role.pricing');
  for (const patch of [
    {
      op: 'replace',
      path: `/entities/${i}/capabilities/0/name`,
      value: 'new_name',
    },
    {
      op: 'replace',
      path: `/entities/${i}`,
      value: Object.fromEntries(
        Object.entries(model.entities[i]!).filter(
          ([key]) => key !== 'capabilities',
        ),
      ),
    },
  ] as const)
    expect(() =>
      prepareCommittedTransaction(
        model,
        { operator: 'apply_model_patch', rationale: 'test', patches: [patch] },
        'mcp',
      ),
    ).toThrow(/define_role_capability/);
});
