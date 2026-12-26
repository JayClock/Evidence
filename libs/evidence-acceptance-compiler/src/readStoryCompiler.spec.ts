import { workspaceConfigSchema } from '@evidence/delivery-contracts';
import { expect, it } from 'vitest';
import { buildDelivery } from '@evidence/api';
import { createAcceptanceModel } from '@evidence/api/testing';
import { projectAcceptanceTests } from './projectSuite.js';

it('trims and aliases the prefix and derives conditional and denied GET probes', () => {
  const model = createAcceptanceModel();
  const story = model.readStories[0]!;
  const step = story.steps.find(
    (s) =>
      s.readKind === 'canonical_detail' &&
      s.targetEntityRef === model.stories[0]!.steps[0]!.workObjectRef,
  )!;
  const denied = model.stories[0]!.steps.map((s) => s.actorRef).find(
    (id) => id !== step.actorRef,
  )!;
  story.prerequisites = [
    { storyId: 'payment', stepId: 'signed', alias: 'order' },
  ];
  story.steps = [
    {
      ...step,
      sequence: 1,
      id: 'check',
      sourceStepRef: 'order#signed',
      deniedActorRefs: [denied],
      expect: { '$.id': 'agreement-001' },
    },
  ];
  const config = workspaceConfigSchema.parse({
    delivery: {
      cache: { etag: 'all-get' },
      auth: { publicReadContexts: [story.primaryContextRef] },
    },
    acceptance: { clockHeader: null },
  });
  const delivery = buildDelivery(model, config.delivery);
  const project = (storyId?: string) =>
    projectAcceptanceTests(model, delivery.routes, storyId, delivery.openapi, {
      delivery,
      includeDerivedNegative: true,
      execution: { auth: config.delivery.auth, acceptance: config.acceptance },
    });
  expect(project().skippedDerivations).toContainEqual(
    expect.objectContaining({
      rule: 'state.deadline_expired',
      sourceFlowId: 'payment',
      sourceStepRef: 'payment#confirmed',
    }),
  );
  const { flows, examples, skippedDerivations } = project(story.id);
  expect(skippedDerivations).toBeUndefined();
  expect(
    flows.filter(({ origin }) => origin === 'authored').map(({ id }) => id),
  ).toEqual([story.id]);
  const positive = flows.find((f) => f.id === story.id)!;
  expect(positive.steps.map((s) => s.route.method)).toEqual(['POST', 'GET']);
  expect(positive.steps.at(-1)!.route.requiresAuth).toBe(true);
  expect(positive.steps[0]!.ref).toMatch(/^order#/);
  const prefix = positive.steps[0]!;
  expect(examples.get(prefix.exampleRef!)).toMatchObject({
    origin: { storyId: 'payment', stepRef: 'signed' },
    value: { id: prefix.generatedId },
  });
  expect(positive.steps.at(-1)).not.toHaveProperty('exampleRef');
  expect(
    flows.find((flow) => flow.derivation?.rule === 'auth.forbidden_role')!
      .steps[0]!.exampleRef,
  ).toEqual(prefix.exampleRef);
  expect(positive.steps.at(-1)).toMatchObject({
    status: 200,
    assertions: { '$.id': 'agreement-001' },
    actingRoleRef: step.actorRef,
  });
  expect(flows.map((f) => f.steps.at(-1))).toContainEqual(
    expect.objectContaining({
      actingRoleRef: denied,
      status: 403,
      assertions: {
        '$.status': 403,
        '$.code': 'role.forbidden',
        '$.type': 'https://evidence.local/problems/role.forbidden',
      },
    }),
  );
  const conditional = flows
    .flatMap(({ steps }) => steps)
    .find(({ status }) => status === 304);
  expect(conditional?.assertions).toEqual({});
});
