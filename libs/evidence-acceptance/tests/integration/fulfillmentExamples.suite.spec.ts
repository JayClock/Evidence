import path from 'node:path';
import { expect, it } from 'vitest';
import {
  buildDeterministicWhatIfTriggers,
  createWhatIfScenario,
  evaluateScenario,
  evaluateWhatIfTrigger,
} from '@evidence/fulfillment';
import { createDomainGraph, resolveStoryTraces } from '@evidence/model-core';
import { createModelSession } from '@evidence/model-session';
import {
  compileAcceptancePlan,
  projectAcceptanceTests,
} from '@evidence/acceptance-compiler';
import { runScopedStubFixture } from '../support/scopedStubFixture.js';
import {
  loadExample,
  persistExamplePlan,
  prepareFixtureWorkspace,
  step,
} from '../support/fulfillmentExamples.js';

it.each([
  'column-subscription',
  'commodity-rfp',
  'freight-dispatch',
  'home-renovation', // Historical multi-entry regression fixture.
  'procurement',
  'procurement-deposit',
  'multi-channel-retail',
  'shared-evidence-performance',
])(
  'projects immutable evidence and ships a deployment-independent acceptance suite for %s',
  async (name) => {
    const { document, snapshot, flows, projection, deliveryPolicy, config } =
      await loadExample(name);
    const graph = createDomainGraph(document);
    for (const story of flows.filter(({ origin }) => origin === 'authored')) {
      const gaps = evaluateScenario(document, story.id).flatMap((step) =>
        step.gaps.map((gap) => `${step.ref}: ${gap}`),
      );
      expect(gaps).toEqual([]);
    }
    const executable = new Set(
      flows.filter(({ origin }) => origin === 'authored').map(({ id }) => id),
    );
    for (const flow of resolveStoryTraces(document).filter(({ flowId }) =>
      executable.has(flowId),
    )) {
      for (const step of flow.steps.filter(
        (s) => s.entityKind === 'fulfillment_request',
      )) {
        expect(
          createWhatIfScenario(graph, flow, step).apply().requestState,
        ).toBe('open');
        for (const trigger of buildDeterministicWhatIfTriggers(
          graph,
          flow,
          step,
        ))
          expect(
            evaluateWhatIfTrigger(graph, flow, step, trigger).breached,
          ).toBe(true);
      }
    }
    const workspaceRoot = await prepareFixtureWorkspace(document, config);
    const compiled = compileAcceptancePlan(
      document,
      projection,
      undefined,
      deliveryPolicy,
    );
    const { plan: published, suitePath } = await persistExamplePlan(
      compiled.plan,
    );
    expect(published).toEqual(compiled.plan);
    for (const { steps } of published.data.flows) {
      for (const step of steps) {
        expect(
          snapshot.contexts.find(({ id }) => id === step.contextRef)?.id,
        ).toBe(step.contextRef);
        if (step.navigation.kind === 'entry')
          expect(path.isAbsolute(step.navigation.path)).toBe(true);
      }
    }
    const { steps: results } = await runScopedStubFixture(
      {
        workspaceRoot,
        suitePath,
        concurrency: 1,
        ...(published.data.execution.acceptance.ownership.mode === 'strict' && {
          authProfiles: {
            primary: Object.fromEntries(
              published.data.flows[0]!.steps.map(({ actingRoleRef }) => [
                actingRoleRef,
                { actor: 'fixture-primary' },
              ]),
            ),
          },
        }),
      },
      published,
      published.data.flows[0]!.id,
      [...new Set(snapshot.routes.map(({ contextRef }) => contextRef))],
    );
    expect(
      results
        .filter(({ passed }) => !passed)
        .map(
          ({
            flow,
            name,
            status,
            expectedStatus,
            assertions,
            failureDetails,
          }) => ({
            flow,
            name,
            status,
            expectedStatus,
            failed: assertions.filter(({ passed }) => !passed),
            failureDetails,
          }),
        ),
    ).toEqual([]);
    const entities = new Map(
      document.entities.map((entity) => [entity.id, entity]),
    );
    for (const route of snapshot.routes)
      expect(entities.get(route.entityRef)?.category).not.toBe('role');
    const publishedIds = new Set(snapshot.routes.map((route) => route.id));
    if (snapshot.openapi.paths['/']?.get) publishedIds.add('api.root');
    for (const flow of flows)
      for (const step of flow.steps)
        expect(publishedIds.has(step.route.id)).toBe(true);
  },
  60_000,
);

it('keeps canonical evidence captures stable when the domain anchor and contract are renamed', async () => {
  const { document } = await loadExample('home-renovation');
  const custom = document.stories.find(({ id }) => id === 'custom-design')!;
  const channel = document.stories.find(
    ({ id }) => id === 'custom-design-custom-design-bidding',
  )!;
  const [brief, proposal] = channel.steps;
  const [sign, start] = custom.steps;
  const house = brief!.pathParameters!.houseId!;
  const briefId = { stepRef: brief!.id, jsonpath: '$.id' };
  proposal!.pathParameters = { briefId };
  start!.pathParameters = {
    contractId: { stepRef: sign!.id, jsonpath: '$.id' },
  };
  const session = createModelSession({ document });
  const rename = (entityId: string, key: string) =>
    session.dispatch({
      operator: 'upsert_entities',
      input: { entities: [{ ref: entityId, key }] },
    }).document;
  const rootId = channel.fixtures![0]!.workObjectRef;
  for (const [key, parentParam, childParam] of [
    ['thing.brief', 'briefId2', 'briefId'],
    ['thing.household', 'householdId', 'briefId'],
  ] as const) {
    const renamed = rename(rootId, key);
    const story = renamed.stories.find(({ id }) => id === channel.id)!;
    expect(story.steps[0]!.pathParameters).toEqual({ [parentParam]: house });
    expect(story.steps[1]!.pathParameters).toEqual({ [childParam]: briefId });
    const projected = projectAcceptanceTests(renamed).flows.find(
      ({ id }) => id === custom.id,
    )!;
    const offer = step(projected, `${channel.id}#${proposal!.id}`);
    expect(offer.route.path).toBe(`/design-briefs/{${childParam}}/designs`);
    expect(
      step(projected, `${channel.id}#${brief!.id}`).captures[
        offer.parameters[childParam]!
      ],
    ).toBe('$.id');
  }
  const renamed = rename(sign!.workObjectRef, 'contract.remodel');
  expect(
    renamed.stories.find(({ id }) => id === custom.id)!.steps[1]!
      .pathParameters,
  ).toEqual({ contractId: { stepRef: sign!.id, jsonpath: '$.id' } });
  const projected = projectAcceptanceTests(renamed).flows.find(
    ({ id }) => id === custom.id,
  )!;
  expect(step(projected, `${custom.id}#${start!.id}`).route.path).toContain(
    '/remodels/{contractId}/',
  );
});
