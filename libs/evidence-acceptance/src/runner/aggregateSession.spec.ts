import { expect, it } from 'vitest';
import { createCatalogModel, catalogIds } from '@evidence/model-core/testing';
import { buildDelivery } from '@evidence/api';
import { projectAcceptanceTests } from '@evidence/acceptance-compiler';
import { startChainSession } from './chainSession.js';
import { renderAcceptanceSuite } from '../renderers/suiteRenderer.js';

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
    const files = renderAcceptanceSuite(suite, {
      indexContext: { delivery, model },
    });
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
