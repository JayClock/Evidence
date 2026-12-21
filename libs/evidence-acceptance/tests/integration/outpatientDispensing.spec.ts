import { assert, expect, it } from 'vitest';
import {
  exampleRoot,
  loadExample,
  loadExamplePlan,
} from '../support/fulfillmentExamples.js';
import { runScopedStubFixture } from '../support/scopedStubFixture.js';

const example = 'outpatient-dispensing';

it('keeps in-house billing and external transfer mutually exclusive after review', async () => {
  const { evaluate } = await loadExample(example);
  const asOf = '2026-06-08T09:22:00+08:00';
  const request = { rx_no: 'RX-04', started_at: asOf };
  for (const approved of [true, false]) {
    for (const external of [true, false]) {
      const reviews = [
        { rx_no: request.rx_no, approved, external, confirmed_at: asOf },
      ];
      expect(
        evaluate(
          'rule.approved-before-charge',
          { bill: request, reviews },
          asOf,
        ),
      ).toBe(approved && !external);
      expect(
        evaluate(
          'rule.transfer-approved',
          { transfer: request, reviews },
          asOf,
        ),
      ).toBe(approved && external);
    }
  }
}, 30_000);

it('uses the agency decision for the same purchase before collecting the balance and dispensing', async () => {
  const workspaceRoot = exampleRoot(example);
  const { plan, suitePath } = await loadExamplePlan(example);
  const flow = plan.data.flows.find(({ id }) => id === 'insured-pickup');
  assert.isDefined(flow, 'Missing insured-pickup journey');
  const step = (ref: string) => {
    const result = flow.steps.find(({ occurrenceId }) => occurrenceId === ref);
    assert.isDefined(result, `Missing journey step: ${ref}`);
    return result;
  };
  const sale = step('pharmacy-purchase#purchase');
  expect(sale.inputs.transfer_id).toBe(
    step('external-visit#transferred').generatedId,
  );
  const bill = step('pharmacy-purchase#coverage');
  const decision = step('pharmacy-purchase/@proof/claim-processing#settled');
  expect(decision.assertions).toMatchObject({
    '$["coverage_id"]': bill.generatedId,
    '$["rx_no"]': sale.inputs.rx_no,
    '$["total_fen"]': bill.inputs.total_fen,
  });
  const copay = step('pharmacy-purchase#copay');
  expect(copay.inputs).not.toHaveProperty('due_fen');
  expect(copay.assertions['$["due_fen"]']).toBe(4000);
  expect(step('pharmacy-purchase#issued').assertions['$["rx_no"]']).toBe(
    sale.inputs.rx_no,
  );
  const contexts = [...new Set(flow.steps.map(({ contextRef }) => contextRef))];
  expect(contexts).toHaveLength(3);
  const { steps } = await runScopedStubFixture(
    { workspaceRoot, suitePath },
    plan,
    flow.id,
    contexts,
  );
  expect(steps.length).toBeGreaterThan(0);
  expect(
    steps.filter(({ passed, driftIssues }) => !passed || driftIssues?.length),
  ).toEqual([]);
}, 30_000);
