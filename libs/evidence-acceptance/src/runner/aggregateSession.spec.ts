import { expect, it } from 'vitest';
import { createCatalogModel, catalogIds } from '@evidence/model-core/testing';
import { buildDelivery } from '@evidence/api';
import {
  compileAcceptancePlan,
  projectAcceptanceTests,
  validateAcceptancePlan,
} from '@evidence/acceptance-compiler';
import { workspaceConfigSchema } from '@evidence/delivery-contracts';
import { startChainSession } from './chainSession.js';
import { parseSuite, suiteManifest } from '../suite/schema.js';
import { renderCompiledAcceptancePlan } from '../renderers/suiteRenderer.js';

it('runs the authored foreign catalog actor and its forbidden-field check with authentication off', async () => {
  const model = createCatalogModel();
  const story = model.domainStories![0]!;
  for (const step of story.steps) step.actorSlot = 'foreign';
  const { delivery: policy, acceptance } = workspaceConfigSchema.parse({
    delivery: { auth: { scheme: 'none' } },
  });
  const delivery = buildDelivery(model, policy);
  const projection = projectAcceptanceTests(
    model,
    delivery.routes,
    undefined,
    delivery.openapi,
    { delivery, execution: { auth: policy.auth, acceptance } },
  );
  const compiled = compileAcceptancePlan(model, projection, undefined, policy);
  const files = renderCompiledAcceptancePlan(compiled, delivery);
  const authored = parseSuite(files[suiteManifest]!).data.flows.find(
    ({ id }) => id === story.id,
  )!;
  expect(
    authored.steps.filter(({ stepKind }) => stepKind === 'domain_write'),
  ).toEqual(
    story.steps.map(({ id }) =>
      expect.objectContaining({
        occurrenceId: `${story.id}#${id}`,
        actorSlot: 'foreign',
      }),
    ),
  );
  const altered = structuredClone(compiled.plan);
  const forbidden = altered.data.flows.find(
    ({ derivation }) => derivation?.rule === 'input.forbidden_field',
  )!;
  const request = forbidden.steps.at(-1)!;
  expect(request.actorSlot).toBe('foreign');
  request.actorSlot = 'primary';
  expect(() => validateAcceptancePlan(altered)).toThrow(
    `Invalid negative source in ${forbidden.id}`,
  );
  request.actorSlot = 'foreign';
  const mismatchedWrite = altered.data.flows
    .find(({ id }) => id === story.id)!
    .steps.find(({ occurrenceId }) => occurrenceId === 'publish#new')!;
  mismatchedWrite.actorSlot = 'primary';
  expect(() => validateAcceptancePlan(altered)).toThrow(
    'Invalid HTTP check specification in publish#new-discover',
  );

  const session = await startChainSession(
    projection,
    {
      ...delivery,
      model,
      document: delivery.openapi,
      contextIds: [catalogIds.context],
    },
    story.id,
    { mode: 'stub' },
    new AbortController().signal,
  );
  try {
    const steps = session.snapshot().steps;
    expect(steps.map(({ ref }) => ref)).toEqual(
      expect.arrayContaining(story.steps.map(({ id }) => `${story.id}#${id}`)),
    );
    for (const { ref } of steps) {
      const { receipt } = await session.invoke({ stepRef: ref });
      expect(receipt.passed, JSON.stringify(receipt)).toBe(true);
    }
    const { receipt } = await session.invoke({
      stepRef: forbidden.derivation!.sourceStepRef,
      caseId: forbidden.id,
    });
    expect(receipt.passed, JSON.stringify(receipt)).toBe(true);
  } finally {
    await session.close();
  }
});

it.each(['singleton', 'collection'])(
  'runs the %s lifecycle and derived rejections through the HTTP stub, including PUT and DELETE',
  async (shape) => {
    const model = createCatalogModel();
    if (shape === 'singleton')
      model.relationships[0]!.sourceCardinality = { min: 0, max: 1 };
    const story = model.domainStories![0]!;
    const chapter = {
      entityRef: catalogIds.chapter,
      actingRoleRef: catalogIds.admin,
      targetStepRef: 'add',
    };
    story.steps.splice(
      2,
      0,
      {
        ...chapter,
        id: 'revise',
        operation: 'replace',
        values: { title: 'Revised' },
      },
      { ...chapter, id: 'read', operation: 'read', values: {} },
      { ...chapter, id: 'remove', operation: 'delete', values: {} },
      { ...story.steps[1]!, id: 'restore' },
    );
    const delivery = buildDelivery(model);
    const suite = projectAcceptanceTests(
      model,
      delivery.routes,
      undefined,
      delivery.openapi,
      { delivery },
    );
    const files = renderCompiledAcceptancePlan(
      compileAcceptancePlan(model, suite),
      delivery,
    );
    const requests = Object.entries(files)
      .filter(([path]) => path.endsWith('.bru'))
      .map(([, value]) => value)
      .join('\n');
    for (const text of [
      'patch {',
      'put {',
      'delete {',
      'If-Match: {{etag_',
      'script:post-response {',
      'bru.setVar("etag_',
      'auth_foreign_',
    ])
      expect(requests.includes(text), text).toBe(true);
    const session = await startChainSession(
      suite,
      {
        ...delivery,
        model,
        document: delivery.openapi,
        contextIds: [catalogIds.context],
      },
      story.id,
      { mode: 'stub' },
      new AbortController().signal,
    );
    try {
      for (const step of session.snapshot().steps) {
        const { receipt } = await session.invoke({ stepRef: step.ref });
        expect(receipt.passed, JSON.stringify(receipt)).toBe(true);
        for (const caseId of step.caseIds) {
          const result = await session.invoke({ stepRef: step.ref, caseId });
          expect(
            result.receipt.passed,
            caseId + JSON.stringify(result.receipt),
          ).toBe(true);
        }
      }
    } finally {
      await session.close();
    }
  },
  30000,
);
