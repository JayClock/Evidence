import { it, expect } from 'vitest';
import { catalogIds, createCatalogModel } from '@evidence/model-core/testing';
import {
  createAggregateRuntime,
  prepareAggregateRuntime,
  type AggregateCommand,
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
    status: 409,
    code: 'invariant.violated',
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
    code: 'guard.rejected',
    failedRuleRef: 'editable',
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
    status: 409,
    code: 'invariant.violated',
    failedRuleRef: 'has-content',
  });
  expect(execute({ ...remove, operation: 'read' })).toMatchObject({
    status: 200,
    values: { title: 'One' },
    etag: published.etag,
  });
});

it.each([
  [403, 'role.forbidden'],
  [404, 'resource.missing'],
] as const)('returns %i %s for a foreign writer', (status, code) => {
  const { publisher, ops, admin } = catalogIds;
  const { execute, preview } = prepareAggregateRuntime(createCatalogModel(), {
    ownershipRejectionStatus: status,
  })();
  const root = success(
    execute({
      operation: 'create',
      address: [],
      entityRef: publisher,
      actingRoleRef: ops,
      actor: 'owner',
      values: { status: 'draft' },
    }),
  );
  const update = {
    operation: 'update',
    address: [root.id],
    entityRef: publisher,
    actingRoleRef: admin,
    actor: 'foreign',
    ifMatch: root.etag,
    values: { status: 'published' },
  } as const;
  expect(preview(update)).toMatchObject({ ok: false, status, code });
  expect(execute(update)).toMatchObject({ ok: false, status, code });
  expect(execute({ ...update, actingRoleRef: 'unknown' })).toMatchObject({
    ok: false,
    status: 403,
    code: 'role.forbidden',
  });
});

it.each([1, 3, 5])(
  'keeps nested writes and reads isolated across %i sibling branches',
  (branches) => {
    const { publisher, chapter, admin, ops } = catalogIds;
    const model = createCatalogModel();
    const definition = model.entities.find(({ id }) => id === chapter);
    if (definition?.category !== 'participant')
      throw new Error('Missing chapter');
    const paragraph = {
      ...definition,
      id: '12345678-1234-4234-8234-123456789006',
      key: 'thing.paragraph',
    };
    model.entities.push(paragraph);
    model.relationships.push({
      ...model.relationships[0]!,
      id: 'has-paragraph',
      sourceRef: paragraph.id,
      targetRef: chapter,
    });
    model.rules.find(({ id }) => id === 'has-content')!.expression =
      'publisher.chapters.all(c, c.paragraphs.all(p, p.title != "denied"))';
    const open = prepareAggregateRuntime(model);
    const active = open();
    const isolated = open();
    const root: AggregateCommand = {
      operation: 'create',
      entityRef: publisher,
      address: [],
      actingRoleRef: ops,
      actor: 'a',
      values: { status: 'draft' },
    };
    let head = success(active.execute(root));
    expect(isolated.execute(root)).toEqual(head);
    const rootId = head.id;
    const paragraphs = Array.from({ length: branches }, (_, index) => {
      const create: AggregateCommand = {
        ...root,
        entityRef: chapter,
        address: [rootId],
        actingRoleRef: admin,
        ifMatch: head.etag,
        values: { title: `Chapter ${index}` },
      };
      const sub = success(active.execute(create));
      const address = [rootId, sub.id];
      const body = { title: `Paragraph ${index}` };
      head = success(
        active.execute({
          ...create,
          entityRef: paragraph.id,
          address,
          ifMatch: sub.etag,
          values: body,
        }),
      );
      return {
        ...create,
        address: [...address, head.id],
        entityRef: paragraph.id,
        values: body,
      };
    });
    const first = paragraphs[0]!;
    const update = {
      ...first,
      operation: 'update' as const,
      ifMatch: head.etag,
      values: { title: 'renamed' },
    };
    expect(
      active.execute({
        ...update,
        address: [...first.address.slice(0, -1), 'missing'],
        ifMatch: 'stale',
      }),
    ).toMatchObject({ code: 'resource.missing' });
    expect(
      active.execute({ ...update, values: { title: 'denied' } }),
    ).toMatchObject({ status: 409, code: 'invariant.violated' });
    for (const item of paragraphs) {
      const read = { ...item, operation: 'read' as const };
      const result = success(active.execute(read));
      expect(result.values).toEqual({
        ...item.values,
        id: item.address.at(-1),
      });
      result.values.title = 'detached';
      expect(active.execute(read)).toMatchObject({
        etag: head.etag,
        values: item.values,
      });
      expect(isolated.execute(read)).toMatchObject({
        code: 'resource.missing',
      });
    }
    const preview = active.preview(update);
    expect(active.execute({ ...first, operation: 'read' })).toMatchObject({
      values: first.values,
      etag: head.etag,
    });
    expect(active.execute(update)).toEqual(preview);
    for (const item of paragraphs.slice(1))
      expect(active.execute({ ...item, operation: 'read' })).toMatchObject({
        values: item.values,
      });
  },
);

it.each(['before_write', 'on_write'] as const)(
  'respects %s rule order and rolls back rejected writes',
  (event) => {
    for (const ids of [
      ['first', 'second'],
      ['second', 'first'],
    ]) {
      const model = createCatalogModel();
      const { publisher, ops } = catalogIds;
      const rule = model.rules.find(({ trigger }) => trigger?.event === event)!;
      model.rules = ids.map((id) => ({
        ...rule,
        id,
        bindings: {},
        expression: 'operation == "create"',
      }));
      const { execute } = createAggregateRuntime(model);
      const input = { entityRef: publisher, actingRoleRef: ops, actor: 'a' };
      const root = success(
        execute({
          ...input,
          operation: 'create',
          address: [],
          values: { status: 'draft' },
        }),
      );
      const target = { ...input, address: [root.id] };
      expect(
        execute({
          ...target,
          operation: 'update',
          ifMatch: root.etag,
          values: { status: 'published' },
        }),
      ).toMatchObject({
        ok: false,
        failedRuleRef: ids[0],
      });
      expect(execute({ ...target, operation: 'read' })).toMatchObject({
        ok: true,
        version: root.version,
        etag: root.etag,
        values: root.values,
      });
    }
  },
);

it.each([1, 2, 5])(
  'previews writes without changing IDs or versions across %i roots',
  (count) => {
    const { publisher, chapter, ops, admin } = catalogIds;
    const runtime = createAggregateRuntime(createCatalogModel());
    const create: AggregateCommand = {
      operation: 'create',
      address: [],
      entityRef: publisher,
      actingRoleRef: ops,
      actor: 'a',
      values: { status: 'draft' },
    };
    const roots = Array.from({ length: count }, () => {
      const expected = runtime.preview(create);
      expect(runtime.preview(create)).toEqual(expected);
      const result = success(runtime.execute(create));
      expect(result).toEqual(expected);
      return result;
    });
    for (const root of roots.toReversed()) {
      const add: AggregateCommand = {
        ...create,
        entityRef: chapter,
        actingRoleRef: admin,
        ifMatch: root.etag,
        address: [root.id],
        values: { title: 'Preview' },
      };
      const expected = runtime.preview(add);
      expect(runtime.list(chapter, [root.id])).toEqual([]);
      expect(
        runtime.execute({ ...create, operation: 'read', address: [root.id] }),
      ).toMatchObject({
        version: root.version,
        etag: root.etag,
      });
      const result = success(runtime.execute(add));
      expect(result).toEqual(expected);
      expect(runtime.list(chapter, [root.id])).toMatchObject([
        { instanceId: result.id, values: { title: 'Preview' } },
      ]);
      const remove = {
        ...create,
        operation: 'delete' as const,
        address: [root.id],
        ifMatch: result.etag,
        values: {},
      };
      const deletion = runtime.preview(remove);
      expect(runtime.list(chapter, [root.id])).toHaveLength(1);
      expect(runtime.execute(remove)).toEqual(deletion);
      expect(runtime.list(chapter, [root.id])).toBeUndefined();
    }
  },
);
