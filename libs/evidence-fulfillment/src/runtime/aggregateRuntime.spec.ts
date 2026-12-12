import { it, expect } from 'vitest';
import { catalogIds, createCatalogModel } from '@evidence/model-core/testing';
import {
  createAggregateRuntime,
  type AggregateResult,
} from './aggregateRuntime.js';
function success(result: AggregateResult) {
  if (!result.ok) throw new Error(JSON.stringify(result));
  return result;
}
it('commits a new version only after validating the whole aggregate and rejects stale and foreign writers', () => {
  const { publisher, chapter, ops, admin } = catalogIds;
  const { execute } = createAggregateRuntime(createCatalogModel());
  const root = success(
    execute({
      operation: 'create',
      address: [],
      entityRef: publisher,
      actingRoleRef: ops,
      actor: 'a',
      values: { status: 'draft' },
    }),
  );
  expect(root.etag).toMatch(/^"[a-f0-9]+"$/);
  const publish = {
    operation: 'update' as const,
    address: [root.id],
    entityRef: publisher,
    actingRoleRef: admin,
    actor: 'a',
    ifMatch: root.etag,
    values: { status: 'published' },
  };
  expect(execute(publish)).toMatchObject({
    status: 422,
    failedRuleRef: 'has-content',
  });
  expect(execute({ ...publish, values: { id: 'bogus' } })).toMatchObject({
    code: 'input.forbiddenField',
  });
  expect(execute({ ...publish, actor: 'b' })).toMatchObject({ status: 403 });
  const child = success(
    execute({
      ...publish,
      operation: 'create',
      entityRef: chapter,
      values: { title: 'One' },
    }),
  );
  expect(child.version).toBe(2);
  expect(execute(publish)).toMatchObject({ status: 412 });
  const published = success(execute({ ...publish, ifMatch: child.etag }));
  expect(execute({ ...publish, ifMatch: published.etag })).toMatchObject({
    status: 409,
  });
  const remove = {
    ...publish,
    operation: 'delete' as const,
    values: {},
    ifMatch: published.etag,
    entityRef: chapter,
    address: [root.id, child.id],
  };
  expect(execute(remove)).toMatchObject({
    status: 422,
    failedRuleRef: 'has-content',
  });
  expect(execute({ ...remove, operation: 'read' })).toMatchObject({
    status: 200,
    values: { title: 'One' },
    etag: published.etag,
  });
});
