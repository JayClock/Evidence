import { expect, it } from 'vitest';
import { catalogIds, createCatalogModel } from '@evidence/model-core/testing';
import { buildDelivery } from '@evidence/api';
import { projectAcceptanceTests } from './projectSuite.js';
import {
  compileDomainStory,
  prependDomainStories,
} from './domainStoryCompiler.js';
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

it.each([0, 1, 4])(
  'retains the first rejected prefix with %i unrelated roots',
  (count) => {
    const model = createCatalogModel();
    const story = model.domainStories![0]!;
    const [create, add, publish] = story.steps;
    story.steps = [
      ...Array.from({ length: count }, (_, i) => ({
        ...create!,
        id: `other-${i}`,
      })),
      create!,
      {
        id: 'inspect',
        operation: 'read',
        entityRef: catalogIds.publisher,
        targetStepRef: 'new',
        actingRoleRef: catalogIds.ops,
        values: {},
      },
      add!,
      publish!,
    ];
    const { routes, openapi } = buildDelivery(model);
    const { flows } = projectAcceptanceTests(model, routes, undefined, openapi);
    const guard = flows.find(
      ({ derivation }) => derivation?.rule === 'domain.before_write',
    );
    expect(guard?.steps).toHaveLength(story.steps.length + 1);
    expect(guard?.steps.at(-1)).toMatchObject({
      ifMatchFrom: 'publish#release',
      assertions: { '$.status': 409, '$.failedRuleRef': 'editable' },
    });
    const invariant = flows.find(
      ({ derivation }) => derivation?.rule === 'domain.on_write',
    );
    expect(invariant?.steps).toHaveLength(count + 2);
    expect(invariant?.steps.at(-1)).toMatchObject({
      ifMatchFrom: 'publish#new',
      dependencies: ['publish#new', 'publish#new'],
      assertions: { '$.status': 422, '$.failedRuleRef': 'has-content' },
    });
  },
);

it.each(['root', 'chapter', 'unrelated'] as const)(
  'only binds journey fixtures to live instances after deleting the %s',
  (deleted) => {
    const { publisher, chapter, admin } = catalogIds;
    const model = createCatalogModel();
    const story = model.domainStories![0]!;
    const [create, add] = story.steps;
    story.steps = [
      create!,
      add!,
      {
        id: 'inspect',
        operation: 'read',
        entityRef: chapter,
        targetStepRef: 'add',
        actingRoleRef: admin,
        values: {},
      },
      { ...create!, id: 'other' },
      {
        id: 'remove',
        operation: 'delete',
        entityRef: deleted === 'chapter' ? chapter : publisher,
        targetStepRef: { root: 'new', chapter: 'add', unrelated: 'other' }[
          deleted
        ],
        actingRoleRef: deleted === 'unrelated' ? create!.actingRoleRef : admin,
        values: {},
      },
    ];
    const { routes } = buildDelivery(model);
    const prerequisite = compileDomainStory(
      model,
      story,
      routes,
      () => undefined,
    );
    const path = '/publishers/publisher-fixture/chapters/chapter-fixture';
    const seed = {
      ref: 'journey#chapter',
      entityRef: chapter,
      path,
      dependsOn: [],
      values: { id: 'chapter-fixture', title: 'Intro' },
      captures: {},
    };
    const read = {
      ...structuredClone(prerequisite.flow.steps[2]!),
      stepKind: 'domain_read' as const,
      ref: seed.ref,
      parameters: {},
      dependencies: [],
      navigation: { kind: 'entry' as const, path },
    };
    const flow = {
      ...prerequisite.flow,
      id: 'journey',
      steps: [read],
      domainSeeds: [seed],
    };
    prependDomainStories(flow, [prerequisite]);
    if (deleted === 'unrelated') {
      expect(read.navigation.path).toBe(read.route.path);
      expect(read.dependencies).toEqual(['publish#add']);
      expect(flow.steps[1]?.generatedId).toBe('chapter-fixture');
    } else {
      expect(read.navigation.path).toBe(path);
      expect(read.dependencies).toEqual([]);
    }
  },
);
