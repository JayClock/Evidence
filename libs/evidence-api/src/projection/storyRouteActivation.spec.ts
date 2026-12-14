import { expect, it } from 'vitest';
import { createAcceptanceModel } from '../testing/acceptance.js';
import { buildDeliveryRoutes } from './routes.js';
import { resolveEffectiveRoutes } from './storyRouteActivation.js';
import { synthesizeReadStories } from './synthesizeReads.js';

it('only publishes actions of living stories and never suggests dormant resources', () => {
  const model = createAcceptanceModel();
  const candidates = buildDeliveryRoutes(model);
  const original = resolveEffectiveRoutes(model, candidates);
  expect(original.effectiveRoutes.some((r) => r.method === 'GET')).toBe(true);
  expect(
    original.effectiveRoutes.every((r) => r.activatedByStories?.length),
  ).toBe(true);
  model.readStories = [];
  const writes = resolveEffectiveRoutes(model, candidates);
  expect(writes.effectiveRoutes.map((r) => r.method)).toEqual([
    'POST',
    'POST',
    'POST',
  ]);
  expect(writes.uncoveredCapabilities.some((r) => r.method === 'GET')).toBe(
    true,
  );
  expect(writes.effectiveRoutes.map((r) => r.path)).toEqual(
    original.effectiveRoutes
      .filter((r) => r.method === 'POST')
      .map((r) => r.path),
  );
  model.stories = [];
  expect(resolveEffectiveRoutes(model, candidates)).toMatchObject({
    effectiveRoutes: [],
    uncoveredCapabilities: [],
  });
});
it('merges explicitly granted readers, diagnoses conflicts and keeps authored sources on re-sync', () => {
  const model = createAcceptanceModel();
  const candidates = buildDeliveryRoutes(model);
  const base = model.readStories[0]!;
  const step = base.steps.find((s) => s.readKind === 'canonical_detail')!;
  const one = {
    ...base,
    id: 'read.one',
    origin: 'authored' as const,
    steps: [{ ...step, sequence: 1 }],
  };
  model.readStories = [one];
  const first = resolveEffectiveRoutes(model, candidates);
  const route = first.effectiveRoutes.find((r) => r.method === 'GET')!;
  expect(route.allowedPartyRoleRefs).toEqual([step.actorRef]);
  const other = candidates
    .find((r) => r.id === route.id)!
    .allowedPartyRoleRefs.find((id) => id !== step.actorRef)!;
  expect(other).toBeTruthy();
  model.readStories.push({
    ...one,
    id: 'read.two',
    steps: [
      {
        ...step,
        sequence: 1,
        actorRef: other,
        deniedActorRefs: [step.actorRef],
      },
    ],
  });
  const result = resolveEffectiveRoutes(model, candidates);
  expect(result.provenanceByRouteId.get(route.id)).toEqual([
    'read.one',
    'read.two',
  ]);
  expect(result.diagnostics).toContainEqual(
    expect.objectContaining({ code: 'API_READ_ROLE_CONFLICT' }),
  );
  model.readStories = [one];
  model.readStories = synthesizeReadStories(model);
  expect(model.readStories).toContainEqual(one);
  expect(synthesizeReadStories(model)).toEqual(model.readStories);
});
