import { workspaceConfigSchema } from '@evidence/schema';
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
  const delivery = buildDelivery(
    model,
    workspaceConfigSchema.parse({
      delivery: {
        cache: { etag: 'all-get' },
        auth: { publicReadContexts: [story.primaryContextRef] },
      },
    }).delivery,
  );
  const { flows } = projectAcceptanceTests(
    model,
    delivery.routes,
    story.id,
    delivery.openapi,
    { delivery, includeDerivedNegative: true },
  );
  const positive = flows.find((f) => f.id === story.id)!;
  expect(positive.steps.map((s) => s.route.method)).toEqual(['POST', 'GET']);
  expect(positive.steps.at(-1)!.route.requiresAuth).toBe(true);
  expect(positive.steps[0]!.ref).toMatch(/^order#/);
  expect(positive.steps.at(-1)).toMatchObject({
    status: 200,
    assertions: { '$.id': 'agreement-001' },
    actingRoleRef: step.actorRef,
  });
  expect(flows.map((f) => f.steps.at(-1))).toContainEqual(
    expect.objectContaining({
      actingRoleRef: denied,
      status: 403,
      assertions: { '$.status': 403, '$.code': 'role.forbidden' },
    }),
  );
  expect(flows.some((f) => f.steps.at(-1)?.status === 304)).toBe(true);
});
