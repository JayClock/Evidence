import type { ReadStoryAST, ReadStoryStep } from '@evidence/schema';
import { expect, it } from 'vitest';
import { createAcceptanceModel } from '../testing/acceptance.js';
import { bindReadStories } from './readStoryBinding.js';
import { findCanonicalDetailRoute } from './routeHelpers.js';
import { buildDeliveryRoutes } from './routes.js';

function paymentReads() {
  const model = createAcceptanceModel();
  const payment = model.stories.find(({ id }) => id === 'payment')!;
  const signed = payment.steps[0]!;
  const requested = payment.steps[1]!;
  const routes = buildDeliveryRoutes(model);
  const detail = findCanonicalDetailRoute(routes, signed.workObjectRef)!;
  const ledger = routes.find(
    ({ id }) => id === `route.ledger.${requested.workObjectRef}`,
  )!;
  const first: ReadStoryStep = {
    id: 'agreement',
    sequence: 1,
    actorRef: detail.allowedPartyRoleRefs[0] ?? signed.actorRef,
    readKind: 'canonical_detail',
    targetEntityRef: detail.entityRef,
  };
  const second: ReadStoryStep = {
    id: 'payments',
    sequence: 2,
    actorRef: ledger.allowedPartyRoleRefs[0] ?? requested.actorRef,
    readKind: 'contextual_collection',
    targetEntityRef: ledger.entityRef,
    sourceStepRef: first.id,
  };
  const story: ReadStoryAST = {
    type: 'read_story',
    id: 'read.payment',
    title: '查阅付款',
    origin: 'authored',
    primaryContextRef: ledger.contextRef,
    steps: [first, second],
  };
  model.readStories = [story];
  return { model, story, first, second, routes, detail, ledger, payment };
}

it('uses sequence to bind a contextual read to the same route in either array order', () => {
  const { model, story, first, second, detail, ledger } = paymentReads();
  const candidates = [
    detail,
    ledger,
    {
      ...ledger,
      id: 'route.alternate-payments',
      path: '/accounts/{accountId}/payments',
      parameterEntityRefs: { accountId: ledger.entityRef },
    },
  ];
  for (const steps of [
    [first, second],
    [second, first],
  ]) {
    story.steps = [...steps];
    const { bindings, diagnostics } = bindReadStories(model, candidates);
    expect(diagnostics).toEqual([]);
    expect([...bindings]).toEqual([
      [`${story.id}#${first.id}`, detail],
      [`${story.id}#${second.id}`, ledger],
    ]);
    expect(story.steps).toEqual(steps);
  }
});

it.each(['missing', 'later', 'unauthorized', 'shadowed'] as const)(
  'rejects a HAL read and its dependent when the explicit source is %s',
  (failure) => {
    const { model, story, first, second, detail, ledger, routes, payment } =
      paymentReads();
    const halRead: ReadStoryStep = {
      ...second,
      halRel: `ev:child-${ledger.path.split('/').at(-1)}`,
    };
    const dependent: ReadStoryStep = {
      ...second,
      id: 'repeat-payments',
      sequence: 4,
      sourceStepRef: halRead.id,
    };
    story.steps = [first, halRead, dependent];
    const healthy = bindReadStories(model, routes);
    expect(healthy.diagnostics).toEqual([]);
    expect(healthy.bindings.get(`${story.id}#${halRead.id}`)).toEqual(ledger);
    expect(healthy.bindings.get(`${story.id}#${dependent.id}`)).toEqual(ledger);

    let candidates = routes;
    if (failure === 'missing') story.steps = [halRead, dependent];
    if (failure === 'later')
      story.steps = [{ ...first, sequence: 3 }, halRead, dependent];
    if (failure === 'shadowed') {
      story.prerequisites = [{ storyId: payment.id, stepId: 'signed' }];
      story.steps = [
        { ...first, id: 'signed' },
        { ...halRead, sourceStepRef: 'signed' },
        dependent,
      ];
    }
    if (failure === 'unauthorized' || failure === 'shadowed') {
      const other = model.entities.find(
        (entity) =>
          entity.category === 'role' &&
          entity.kind === 'party' &&
          entity.id !== first.actorRef,
      )!;
      candidates = routes.map((route) =>
        route.id === detail.id
          ? { ...detail, allowedPartyRoleRefs: [other.id] }
          : route,
      );
    }

    const { bindings, diagnostics } = bindReadStories(model, candidates);
    for (const step of [halRead, dependent]) {
      const key = `${story.id}#${step.id}`;
      expect(bindings.has(key)).toBe(false);
      expect(diagnostics).toContainEqual(
        expect.objectContaining({
          code: 'API_READ_STORY_INVALID',
          location: key,
        }),
      );
    }
  },
);

it('keeps qualified and bare sources inside an aliased prerequisite cutoff', () => {
  const { model, story, second, routes, ledger, payment } = paymentReads();
  story.prerequisites = [
    { storyId: payment.id, alias: 'setup', stepId: 'signed' },
  ];
  for (const sourceStepRef of ['setup#signed', 'signed']) {
    story.steps = [{ ...second, sourceStepRef }];
    const { bindings, diagnostics } = bindReadStories(model, routes);
    expect(diagnostics).toEqual([]);
    expect(bindings.get(`${story.id}#${second.id}`)).toEqual(ledger);
  }
  for (const sourceStepRef of ['setup#requested', `${payment.id}#signed`]) {
    story.steps = [{ ...second, sourceStepRef }];
    const { bindings, diagnostics } = bindReadStories(model, routes);
    expect(bindings.size).toBe(0);
    expect(diagnostics).toContainEqual(
      expect.objectContaining({ code: 'API_READ_STORY_INVALID' }),
    );
  }
  story.prerequisites[0]!.stepId = 'missing';
  story.steps = [{ ...second, sourceStepRef: 'setup#signed' }];
  const { bindings, diagnostics } = bindReadStories(model, routes);
  expect(bindings.size).toBe(0);
  expect(diagnostics.map(({ code }) => code)).toEqual([
    'API_READ_PREREQUISITE_INVALID',
    'API_READ_STORY_INVALID',
  ]);
});
