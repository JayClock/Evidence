import { cpSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { readModelDirectory } from '@evidence/model-io';
import type { RuleAST } from '@evidence/schema';

export const initialPaymentCounterexample = 'nonpositive';

export async function copyPaymentGuardModel(model: string) {
  cpSync(
    resolve(
      import.meta.dirname,
      '../../evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model',
    ),
    model,
    { recursive: true },
  );
  const { document, issues } = await readModelDirectory(model);
  const story = document.stories.find(({ id }) => id === 'payment');
  const request = story?.steps.find(({ id }) => id === 'requested');
  if (issues.length || !story || !request)
    throw new Error('Missing payment request in test fixture');
  const rule = {
    type: 'rule',
    id: 'rule.minimum-quantity',
    kind: 'eligibility',
    label: 'Minimum order quantity',
    description: 'Quantity must be greater than zero',
    contextRef: story.primaryContextRef,
    trigger: { event: 'before_emit', subjectRef: request.workObjectRef },
    bindings: { request: { ref: request.workObjectRef } },
    expression: 'request.quantity > 0',
    resultType: 'bool',
    counterexamples: [
      {
        id: initialPaymentCounterexample,
        title: 'Reject zero quantity',
        storyId: story.id,
        atStepId: request.id,
        inputs: { quantity: 0 },
      },
    ],
  } satisfies RuleAST;
  writeFileSync(
    resolve(model, 'rules/rule--minimum-quantity.json'),
    JSON.stringify(rule),
  );
  return { document, rule };
}
