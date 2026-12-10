import { expect, it } from 'vitest';
import { createAcceptanceModel } from '@evidence/api/testing';
import { projectAcceptanceTests } from '@evidence/acceptance-compiler';
import { fingerprintFlow, selectAcceptanceFlows } from './selection.js';

const fixture = () =>
  projectAcceptanceTests(
    createAcceptanceModel(),
    undefined,
    undefined,
    undefined,
    { includeDerivedNegative: false },
  );

it('runs the baseline for regression and selects only complete changed/new current flows for DoD', () => {
  const baseline = fixture();
  baseline.modelId = 'baseline';
  const current = structuredClone(baseline);
  current.modelId = 'current';
  current.flows[0]!.steps[0]!.status = 202;
  current.flows.push({ ...structuredClone(current.flows[0]!), id: 'new' });
  const regression = selectAcceptanceFlows(current, {
    baseline,
    gate: 'regression',
  });
  expect(regression).toEqual(baseline);
  expect(regression.flows[0]!.steps).not.toBe(baseline.flows[0]!.steps);
  expect(selectAcceptanceFlows(current, { baseline, gate: 'dod' })).toEqual(
    current,
  );
  expect(
    selectAcceptanceFlows(baseline, { baseline, gate: 'dod' }).flows,
  ).toEqual([]);
  expect(() =>
    selectAcceptanceFlows(baseline, {
      baseline,
      gate: 'dod',
      filter: 'missing',
    }),
  ).toThrow('No acceptance flows');
});

it('applies substring/glob, all tags and tag-only gates without dropping upstream steps', () => {
  const projection = fixture();
  const flow = projection.flows[0]!;
  flow.id = 'deposit-new';
  flow.tags = ['payment', 'regression'];
  const extra = {
    ...structuredClone(flow),
    id: 'deposit-old',
    tags: ['payment', 'dod'],
  };
  projection.flows.push(extra);
  expect(
    selectAcceptanceFlows(projection, {
      filter: 'deposit-n?w',
      tags: ['payment'],
    }).flows,
  ).toEqual([flow]);
  expect(
    selectAcceptanceFlows(projection, { filter: 'posi', gate: 'dod' }).flows,
  ).toEqual([extra]);
  expect(
    selectAcceptanceFlows(projection, { gate: 'regression' }).flows,
  ).toEqual([flow]);
  expect(() =>
    selectAcceptanceFlows(projection, { tags: ['unknown'] }),
  ).toThrow('No acceptance flows');
  expect(() =>
    selectAcceptanceFlows(projection, { tags: ['flow:deposit-new'] }),
  ).toThrow('No acceptance flows');
  expect(() =>
    selectAcceptanceFlows({ ...projection, flows: [flow, flow] }, {}),
  ).toThrow('duplicate flow');
});

it('filters by tier and exact derivation rule without selecting the parent', () => {
  const projection = projectAcceptanceTests(createAcceptanceModel());
  const selected = selectAcceptanceFlows(projection, {
    tiers: ['derived_negative'],
    rules: ['auth.forbidden_role'],
  }).flows;
  expect(selected.length).toBeGreaterThan(0);
  expect(selected).toEqual(
    projection.flows.filter(
      ({ derivation }) => derivation?.rule === 'auth.forbidden_role',
    ),
  );
});

it('promotes changed DoD flows within their tier while retaining selected ancestors', () => {
  const baseline = fixture();
  const source = baseline.flows[0]!;
  baseline.flows.push(
    { ...source, id: 'tagged', tier: 'happy', tags: ['dod'] },
    { ...source, id: 'parent', tier: 'happy', tags: ['dod'] },
    { ...source, id: 'intermediate', tier: 'happy', parentFlowId: 'parent' },
    {
      ...structuredClone(source),
      id: 'child',
      tier: 'happy',
      parentFlowId: 'intermediate',
    },
    { ...source, id: 'unchanged', tier: 'happy' },
  );
  source.tags = ['dod'];
  const current = structuredClone(baseline);
  current.flows[4]!.steps[0]!.inputs = { changed: true };
  expect(
    selectAcceptanceFlows(current, { baseline, gate: 'dod' }).flows.map(
      ({ id }) => id,
    ),
  ).toEqual([source.id, 'parent', 'child', 'tagged']);
});

it('ignores mapping ordinals and documentation, but detects a changed capture producer or path', () => {
  const baseline = fixture().flows[0]!;
  const changed = structuredClone(baseline);
  changed.id = 'for a different report';
  changed.tags = ['dod'];
  const first = changed.steps[0]!;
  const producer = changed.steps.find(({ ref }) => ref.endsWith('#requested'))!;
  const [variable, path] = Object.entries(producer.captures)[0]!;
  const oldRef = producer.ref;
  producer.ref = 'a different label';
  producer.captures = { renumbered: path };
  for (const consumer of changed.steps) {
    consumer.dependencies = consumer.dependencies.map((ref) =>
      ref === oldRef ? producer.ref : ref,
    );
    if (
      consumer.navigation.kind !== 'entry' &&
      consumer.navigation.fromStepRef === oldRef
    )
      consumer.navigation.fromStepRef = producer.ref;
    consumer.parameters = Object.fromEntries(
      Object.entries(consumer.parameters).map(([parameter, name]) => [
        parameter,
        name === variable ? 'renumbered' : name,
      ]),
    );
  }
  const schemas = fixture().responseSchemas!;
  const key = first!.responseSchemaRef!;
  const annotated = {
    ...schemas,
    [key]: { ...schemas[key], description: 'docs', 'x-author': 'docs' },
  };
  expect(fingerprintFlow(changed, annotated)).toBe(
    fingerprintFlow(baseline, schemas),
  );
  producer!.captures.renumbered = '$.newId';
  expect(fingerprintFlow(changed)).not.toBe(fingerprintFlow(baseline));
  first!.captures.renumbered = path;
  delete producer!.captures.renumbered;
  expect(fingerprintFlow(changed)).not.toBe(fingerprintFlow(baseline));
});

it('treats clocks, roles, statuses, route templates, inputs and typed assertions as executable semantics', () => {
  const baseline = fixture().flows[0]!;
  const original = fingerprintFlow(baseline);
  const step = baseline.steps[0]!;
  const compare = (change: Partial<typeof step>) => {
    expect(
      fingerprintFlow({
        ...baseline,
        steps: [{ ...step, ...change }, ...baseline.steps.slice(1)],
      }),
    ).not.toBe(original);
  };
  compare({ asOf: '2026-07-01T12:00:00Z' });
  compare({ actingRoleRef: 'role.changed' });
  compare({ status: 400 });
  compare({ route: { ...step.route, path: '/other' } });
  compare({ inputs: { ...step.inputs, amount: '500' } });
  compare({ assertions: { ...step.assertions, '$.someValue': null } });
});

it('strips only schema-node annotations, not business property names and const data', () => {
  const prior = fixture();
  const first = prior.flows[0]!.steps[0]!;
  first.responseSchemaRef = 'deduped';
  prior.responseSchemas = {
    deduped: {
      properties: {
        description: { type: 'string', description: 'annotation' },
        default: { const: { description: 'business data' } },
      },
    },
  };
  const head = structuredClone(prior);
  head.responseSchemas!.deduped = {
    properties: {
      default: { const: { description: 'business data' } },
      description: { type: 'string', title: 'new docs' },
    },
  };
  expect(
    selectAcceptanceFlows(head, { baseline: prior, gate: 'dod' }).flows,
  ).toEqual([]);
  head.responseSchemas!.deduped = {
    properties: {
      default: { const: { description: 'changed' } },
      description: { type: 'string' },
    },
  };
  expect(
    selectAcceptanceFlows(head, { baseline: prior, gate: 'dod' }).flows,
  ).toEqual(head.flows);
});

it('compares navigation, required relations and polling settings as incremental wire semantics', () => {
  const baseline = fixture();
  const [first, request, confirm] = baseline.flows[0]!.steps;
  request!.asyncPoll = {
    maxAttempts: 4,
    intervalMs: 20,
    requiredLinkRels: ['self'],
    results: [
      {
        name: 'confirmation.payment',
        afterStepRef: confirm!.ref,
        parameters: {},
        readerRoleRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
      },
    ],
  };
  first!.requiredLinkRels = ['self', 'ev:request-payment'];
  const fp = fingerprintFlow(baseline.flows[0]!);
  for (const mutate of [
    (steps: (typeof baseline.flows)[0]['steps']) => {
      steps[0]!.requiredLinkRels = ['self'];
    },
    (steps: (typeof baseline.flows)[0]['steps']) => {
      steps[1]!.asyncPoll = { ...steps[1]!.asyncPoll!, intervalMs: 50 };
    },
    (steps: (typeof baseline.flows)[0]['steps']) => {
      steps[2]!.navigation = {
        kind: 'follow-location',
        fromStepRef: steps[1]!.ref,
      };
    },
  ]) {
    const flow = structuredClone(baseline.flows[0]!);
    mutate(flow.steps);
    expect(fingerprintFlow(flow)).not.toBe(fp);
  }
});
