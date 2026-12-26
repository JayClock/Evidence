import { expect, it } from 'vitest';
import {
  catalogIds,
  createCatalogModel,
  fixtureRuleOfKind,
} from '@evidence/model-core/testing';
import { buildDelivery } from '@evidence/api';
import { workspaceConfigSchema } from '@evidence/delivery-contracts';
import { projectAcceptanceTests } from './projectSuite.js';
import {
  compileDomainStory,
  prependDomainStories,
} from './domainStoryCompiler.js';
it('captures ancestor identities, uses the latest root version and covers domain defenses', () => {
  const model = createCatalogModel();
  const { routes, openapi } = buildDelivery(model);
  const suite = projectAcceptanceTests(model, routes, undefined, openapi);
  const [create, add, publish] = suite.flows[0]!.steps.filter(
    (s) => s.stepKind === 'domain_write',
  );
  expect(publish!.navigation).toMatchObject({
    kind: 'follow-hal',
    rel: 'ev:update-publisher',
  });
  expect(Object.values(add!.parameters)).toEqual(Object.keys(create!.captures));
  expect(publish!.ifMatchFrom).toBe('publish#release-discover');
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
      'auth.unauthenticated',
      'domain.before_write',
      'domain.on_write',
      'request.preconditionFailed',
      'input.forbidden_field',
    ]),
  );
});

it.each([
  [403, 'role.forbidden'],
  [404, 'resource.missing'],
] as const)('derives domain ownership probes for %i %s', (status, code) => {
  const model = createCatalogModel();
  const { routes, openapi } = buildDelivery(model);
  const {
    delivery: { auth },
    acceptance,
  } = workspaceConfigSchema.parse({
    acceptance: { ownership: { mode: 'strict', rejectionStatus: status } },
  });
  const { flows } = projectAcceptanceTests(model, routes, undefined, openapi, {
    execution: { auth, acceptance },
  });
  const foreign = flows.filter(
    ({ derivation }) => derivation?.rule === 'auth.foreign_instance',
  );
  expect(foreign.length).toBeGreaterThan(0);
  for (const flow of foreign) {
    expect(flow.steps.at(-1)).toMatchObject({
      actorSlot: 'foreign',
      status,
      assertions: {
        '$.status': status,
        '$.code': code,
        '$.type': `https://evidence.local/problems/${code}`,
      },
    });
    expect(flow.steps.at(-2)).toMatchObject({
      ref: `${flow.steps.at(-1)!.ref}-discover`,
      actorSlot: 'foreign',
      status: 200,
      forbiddenLinkRels: [expect.stringMatching(/^ev:/)],
    });
  }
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
    expect(
      guard?.steps.filter((s) => !s.ref.endsWith('-discover')),
    ).toHaveLength(story.steps.length + 1);
    expect(guard?.steps.at(-1)).toMatchObject({
      ifMatchFrom: 'publish#release',
      assertions: { '$.status': 409, '$.failedRuleRef': 'editable' },
    });
    const invariant = flows.find(
      ({ derivation }) => derivation?.rule === 'domain.on_write',
    );
    expect(
      invariant?.steps.filter((s) => !s.ref.endsWith('-discover')),
    ).toHaveLength(count + 2);
    expect(invariant?.steps.at(-1)).toMatchObject({
      ifMatchFrom: 'publish#new',
      dependencies: ['publish#new', 'publish#new'],
      assertions: {
        '$.status': 409,
        '$.code': 'invariant.violated',
        '$.type': 'https://evidence.local/problems/invariant.violated',
        '$.failedRuleRef': 'has-content',
      },
    });
  },
);

it('replays each declared domain counterexample even without automatic probes', () => {
  const model = createCatalogModel();
  const example = {
    id: 'empty',
    title: '拒绝空白出版',
    storyId: 'publish',
    atStepId: 'new',
    inputs: { status: 'published' },
    expect: { '$.title': 'Conflict' },
  };
  const rule = fixtureRuleOfKind(
    model.rules.find(({ id }) => id === 'has-content'),
    'invariant',
  );
  rule.counterexamples = [
    example,
    { ...example, id: 'early', atStepId: 'release', basedOn: ['new'] },
  ];
  const project = () => projectAcceptanceTests(model, undefined, 'publish');
  const cases = project().flows.filter(
    (flow) => flow.origin === 'rule_counterexample',
  );
  expect(
    cases.map(({ counterexample }) => counterexample?.counterexampleId),
  ).toEqual(['empty', 'early']);
  for (const flow of cases)
    expect(flow.steps.at(-1)).toMatchObject({
      status: 409,
      assertions: {
        '$.status': 409,
        '$.code': 'invariant.violated',
        '$.type': 'https://evidence.local/problems/invariant.violated',
        '$.failedRuleRef': rule.id,
        '$.title': 'Conflict',
      },
    });
  expect(cases[1]!.steps.at(-1)?.ifMatchFrom).toBe('publish#new');
  example.expect['$.title'] = 'Other';
  expect(project).toThrow(
    "runtime response disagrees with assertion '$.title'",
  );
  example.expect['$.title'] = 'Conflict';
  model.rules.unshift({ ...rule, id: 'other', counterexamples: [] });
  expect(project).toThrow(
    'runtime returned 409 invariant.violated (other), expected 409 invariant.violated (has-content)',
  );
  model.rules.shift();
  example.inputs.status = 'draft';
  expect(project).toThrow('runtime accepted the counterexample');
});

it('sets immutable caller fields on create and probes their rejection on replacement', () => {
  const model = createCatalogModel();
  const { chapter, admin } = catalogIds;
  const entity = model.entities.find(({ id }) => id === chapter)!;
  entity.attributes!.push({
    name: 'chapter_code',
    label: '章节代码',
    meaning: '登记时确定的章节代码',
    valueType: 'string',
    required: true,
    immutable: true,
  });
  const story = model.domainStories![0]!;
  story.steps[1]!.values.chapter_code = 'intro';
  story.steps.push({
    id: 'replace',
    operation: 'replace',
    entityRef: chapter,
    targetStepRef: 'add',
    actingRoleRef: admin,
    values: { title: 'Revised intro' },
  });

  const { routes, openapi } = buildDelivery(model);
  const { flows } = projectAcceptanceTests(model, routes, undefined, openapi);
  const replacement = flows[0]!.steps.at(-1)!;
  expect(replacement.route.fields.map(({ name }) => name)).toEqual(['title']);
  expect(replacement.assertions['$["chapter_code"]']).toBe('intro');
  expect(
    flows
      .find(
        ({ derivation }) => derivation?.distinguishingKey === 'chapter_code',
      )
      ?.steps.at(-1),
  ).toMatchObject({
    inputs: { title: 'Revised intro', chapter_code: 'forbidden' },
    assertions: {
      '$.code': 'input.forbiddenField',
      '$.type': 'https://evidence.local/problems/input.forbiddenField',
    },
  });
});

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
    prependDomainStories(flow, [prerequisite], new Map());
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
