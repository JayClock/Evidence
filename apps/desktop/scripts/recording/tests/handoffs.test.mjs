import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { roleHandoffs } from '../actions/handoffs.mjs';
import { root } from '../runtime/workspace.mjs';

async function example(id) {
  const read = async (file) =>
    JSON.parse(
      await readFile(
        path.join(root, 'examples', id, '.evidence', file),
        'utf8',
      ),
    );
  const status = await read('delivery/release/delivery-status.json');
  const map = await read('delivery/release/interaction-map.json');
  const suite = await read('acceptance/evidence-acceptance.json');
  return { status, map, suite, check: () => roleHandoffs(status, map, suite) };
}

test('subscription role changes need a linked downstream action in an authored flow', async () => {
  const { check, suite } = await example('column-subscription');
  const { rows, target } = check();
  assert.deepEqual(target, ['仅清单']);
  assert.equal(rows.length, 17);
  assert(rows.every((r) => r.actor !== r.nextRole && r.from && r.to));
  for (const step of suite.stepDefinitions) {
    if (step.route.operationId === 'confirmConfirmationSubscriptionPayment')
      step.dependencies = [];
  }
  assert.throws(check, /No demonstrated handoff/);
});

test('freight explicitly excludes two unused writers and records direct entries', async () => {
  const { check, map } = await example('freight-dispatch');
  const rows = check().rows;
  assert.equal(rows.length, 15);
  assert.deepEqual(
    rows
      .filter((r) => r.excluded)
      .map((r) => r.actor)
      .sort(),
    ['承运方', '结算开票方'],
  );
  for (const actor of ['撮合服务商', '运费支付方'])
    assert(
      rows.some((r) => r.actor === actor && r.navigation?.[0] === 'entry'),
    );
  const payer = map.roles.find((r) => r.label === '运费支付方');
  payer.operations = payer.operations.filter(
    (op) => op.operationId !== 'signContractFreightSettlement',
  );
  assert.throws(check, assert.AssertionError);
});
